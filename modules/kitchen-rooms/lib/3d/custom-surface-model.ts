import * as THREE from "three";

export type CustomCeilingStyle =
  | "coffered_grid"
  | "timber_beams"
  | "tray_cove"
  | "slat_planks"
  | "paneled_medallion"
  | "flat_architectural";

export interface CustomCeilingBlueprint {
  style: CustomCeilingStyle;
  gridCols: number;
  gridRows: number;
  beamCount: number;
  primaryColor: string;
  trimColor: string;
  hasPerimeterSoffit: boolean;
  hasCenterFixture: "chandelier" | "pendants" | "medallion" | "none";
  hasRecessedLights: boolean;
  hasWarmCove: boolean;
  reliefDepthInches: number;
}

export type SurfaceEnhancementKind =
  | "ceiling"
  | "floor"
  | "wall"
  | "backsplash"
  | "countertop";

export interface EnhancedSurfaceTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  displacementMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  blueprint?: CustomCeilingBlueprint;
}

const DEFAULT_CEILING_BLUEPRINT: CustomCeilingBlueprint = {
  style: "paneled_medallion",
  gridCols: 3,
  gridRows: 3,
  beamCount: 4,
  primaryColor: "#F8FAFC",
  trimColor: "#E2E8F0",
  hasPerimeterSoffit: true,
  hasCenterFixture: "medallion",
  hasRecessedLights: true,
  hasWarmCove: false,
  reliefDepthInches: 3.6,
};

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Pure pixel-structure & contrast analyzer that works on raw RGBA pixel data
 * (usable both in the browser canvas pipeline and in Node unit tests).
 */
export function analyzeCeilingPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): CustomCeilingBlueprint {
  if (!rgba.length || width < 4 || height < 4) {
    return { ...DEFAULT_CEILING_BLUEPRINT };
  }

  let borderR = 0;
  let borderG = 0;
  let borderB = 0;
  let borderLum = 0;
  let borderCount = 0;
  let warmBorderCount = 0;

  let centerR = 0;
  let centerG = 0;
  let centerB = 0;
  let centerLum = 0;
  let centerCount = 0;
  let peakBrightCenter = 0;

  const colMeans = new Float32Array(width);
  const rowMeans = new Float32Array(height);

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      rowSum += lum;
      colMeans[x] += lum / height;

      const isBorder =
        x < width * 0.16 ||
        x > width * 0.84 ||
        y < height * 0.16 ||
        y > height * 0.84;

      if (isBorder) {
        borderR += r;
        borderG += g;
        borderB += b;
        borderLum += lum;
        borderCount++;
        if (r > 215 && g > 195 && r - b > 30) {
          warmBorderCount++;
        }
      } else {
        centerR += r;
        centerG += g;
        centerB += b;
        centerLum += lum;
        centerCount++;
        if (lum > 235) peakBrightCenter++;
      }
    }
    rowMeans[y] = rowSum / width;
  }

  const avgBorderLum = borderCount ? borderLum / borderCount : 200;
  const avgCenterLum = centerCount ? centerLum / centerCount : 200;

  let hTransitions = 0;
  let vTransitions = 0;
  let hEnergy = 0;
  let vEnergy = 0;
  for (let x = 1; x < width - 1; x++) {
    const d = Math.abs(colMeans[x + 1] - colMeans[x - 1]);
    vEnergy += d;
    if (d > 8) vTransitions++;
  }
  for (let y = 1; y < height - 1; y++) {
    const d = Math.abs(rowMeans[y + 1] - rowMeans[y - 1]);
    hEnergy += d;
    if (d > 8) hTransitions++;
  }

  const avgCR = centerCount ? centerR / centerCount : 240;
  const avgCG = centerCount ? centerG / centerCount : 242;
  const avgCB = centerCount ? centerB / centerCount : 245;
  const avgBR = borderCount ? borderR / borderCount : 230;
  const avgBG = borderCount ? borderG / borderCount : 232;
  const avgBB = borderCount ? borderB / borderCount : 236;

  const isWoodTone =
    avgCR > avgCB + 18 && avgCR > 75 && avgCR < 210 && avgCG < 185;
  const lumStep = Math.abs(avgBorderLum - avgCenterLum);
  const warmCoveDetected = warmBorderCount / Math.max(1, borderCount) > 0.04;
  const centerRatio = peakBrightCenter / Math.max(1, centerCount);

  let style: CustomCeilingStyle = "paneled_medallion";
  let gridCols = 3;
  let gridRows = 3;
  let beamCount = 4;
  let reliefDepth = 3.6;

  if (hEnergy > vEnergy * 1.45 && (hTransitions >= 6 || isWoodTone)) {
    style = hTransitions > Math.max(12, height * 0.14) ? "slat_planks" : "timber_beams";
    beamCount = style === "timber_beams" ? 5 : 16;
    reliefDepth = style === "timber_beams" ? 5.5 : 1.8;
  } else if (vEnergy > hEnergy * 1.45 && (vTransitions >= 6 || isWoodTone)) {
    style = "timber_beams";
    beamCount = 5;
    reliefDepth = 5.5;
  } else if (
    (warmCoveDetected || lumStep > 16) &&
    hTransitions <= 4 &&
    vTransitions <= 4
  ) {
    style = "tray_cove";
    reliefDepth = 4.8;
  } else if (hTransitions >= 5 && vTransitions >= 5) {
    style = "coffered_grid";
    gridCols = Math.min(4, Math.max(2, Math.round(vTransitions / 5)));
    gridRows = Math.min(4, Math.max(2, Math.round(hTransitions / 5)));
    reliefDepth = 4.2;
  } else if (lumStep > 16 || warmCoveDetected) {
    style = "tray_cove";
    reliefDepth = 4.8;
  } else if (isWoodTone) {
    style = "timber_beams";
    beamCount = 4;
    reliefDepth = 5.0;
  } else if (lumStep < 5 && hTransitions < 3 && vTransitions < 3) {
    style = "flat_architectural";
    reliefDepth = 2.4;
  }

  return {
    style,
    gridCols,
    gridRows,
    beamCount,
    primaryColor: rgbToHex(avgCR, avgCG, avgCB),
    trimColor: rgbToHex(
      Math.min(255, avgBR * 1.03),
      Math.min(255, avgBG * 1.03),
      Math.min(255, avgBB * 1.03),
    ),
    hasPerimeterSoffit:
      style === "coffered_grid" ||
      style === "tray_cove" ||
      style === "paneled_medallion" ||
      lumStep > 10,
    hasCenterFixture:
      centerRatio > 0.08
        ? style === "coffered_grid"
          ? "chandelier"
          : "pendants"
        : style === "flat_architectural"
          ? "none"
          : "medallion",
    hasRecessedLights: true,
    hasWarmCove: warmCoveDetected || style === "tray_cove",
    reliefDepthInches: reliefDepth,
  };
}

/**
 * Colour-faithful tone adjustment for wall, floor, backsplash and countertop
 * images. The pixel's own hue and saturation are kept: all three channels are
 * scaled by one factor derived from a gently stretched luminance, and that
 * factor is bounded so the texture stays the colour of the generated image.
 * (Stretching each channel independently over the luminance range turned
 * dark, low-contrast images such as navy panelling into saturated azure.)
 */
export function mapSurfacePixelColor(
  rIn: number,
  gIn: number,
  bIn: number,
  low: number,
  span: number,
  sCurveStrength: number,
): [number, number, number] {
  const origLum = Math.max(1, 0.299 * rIn + 0.587 * gIn + 0.114 * bIn);
  const stretched = Math.max(
    0,
    Math.min(1, ((origLum - low) * (244 / Math.max(1, span)) + 6) / 255),
  );
  const curved = Math.max(
    0,
    Math.min(1, stretched + sCurveStrength * Math.sin(stretched * Math.PI * 2) * -0.25),
  );
  // Move only part of the way toward the stretched value, then bound it.
  const targetLum = origLum + (curved * 255 - origLum) * 0.3;
  let ratio = Math.max(0.9, Math.min(1.12, targetLum / origLum));
  const maxChan = Math.max(rIn, gIn, bIn);
  if (maxChan * ratio > 255) ratio = 255 / Math.max(1, maxChan);
  return [clampByte(rIn * ratio), clampByte(gIn * ratio), clampByte(bIn * ratio)];
}

/**
 * Separable 2D box blur (2 passes = smooth Gaussian-like relief) used to convert
 * noisy/sharp luminance into clean 3D vertex displacement without jagged spikes.
 */
function smoothField(
  src: Float32Array,
  w: number,
  h: number,
  radius: number,
): Float32Array {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const diam = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const cx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
        sum += src[rowOff + cx];
      }
      tmp[rowOff + x] = sum / diam;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const cy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
        sum += tmp[cy * w + x];
      }
      dst[y * w + x] = sum / diam;
    }
  }
  return dst;
}

/**
 * Enhances contrast & micro-sharpness of an uploaded image and synthesizes
 * matching PBR color, normal, displacement, emissive (for LEDs), bump, and
 * roughness maps so uploaded surface/ceiling designs look truly 3D & realistic.
 */
export function buildEnhancedSurfaceTextureSet(
  source: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  kind: SurfaceEnhancementKind,
  aiBlueprint?: Partial<CustomCeilingBlueprint> | null,
  maxAnisotropy = 4,
): EnhancedSurfaceTextureSet {
  const srcW =
    "naturalWidth" in source && source.naturalWidth
      ? source.naturalWidth
      : source.width || 512;
  const srcH =
    "naturalHeight" in source && source.naturalHeight
      ? source.naturalHeight
      : source.height || 512;

  // Preserve the entire ceiling border and architectural symmetry (zero forced edge crop)
  const cropFrac = 0;
  const cropX = Math.round(srcW * cropFrac);
  const cropY = Math.round(srcH * cropFrac);
  const cropW = Math.max(32, srcW - cropX * 2);
  const cropH = Math.max(32, srcH - cropY * 2);

  const targetSize = kind === "ceiling" ? 1024 : 1024;
  const scale = Math.min(1, targetSize / Math.max(cropW, cropH, 1));
  const w = Math.max(64, Math.round(cropW * scale));
  const h = Math.max(64, Math.round(cropH * scale));

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const colorCtx = colorCanvas.getContext("2d", { willReadFrequently: true });

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext("2d");

  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = w;
  normalCanvas.height = h;
  const normalCtx = normalCanvas.getContext("2d");

  const dispCanvas = document.createElement("canvas");
  dispCanvas.width = w;
  dispCanvas.height = h;
  const dispCtx = dispCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const roughCtx = roughCanvas.getContext("2d");

  const emissiveCanvas = kind === "ceiling" ? document.createElement("canvas") : null;
  if (emissiveCanvas) {
    emissiveCanvas.width = w;
    emissiveCanvas.height = h;
  }
  const emissiveCtx = emissiveCanvas?.getContext("2d") || null;

  let detectedBlueprint: CustomCeilingBlueprint | undefined;

  if (colorCtx && bumpCtx && normalCtx && dispCtx && roughCtx) {
    colorCtx.drawImage(
      source as CanvasImageSource,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      w,
      h,
    );
    const imgData = colorCtx.getImageData(0, 0, w, h);
    const data = imgData.data;

    const hist = new Uint32Array(256);
    const totalPixels = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const lum = clampByte(
        0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2],
      );
      hist[lum]++;
    }
    let low = 0;
    let high = 255;
    let cum = 0;
    const lowTarget = totalPixels * 0.02;
    const highTarget = totalPixels * 0.98;
    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (cum >= lowTarget) {
        low = v;
        break;
      }
    }
    cum = 0;
    for (let v = 255; v >= 0; v--) {
      cum += hist[v];
      if (cum >= totalPixels - highTarget) {
        high = v;
        break;
      }
    }
    const span = Math.max(28, high - low);
    // Preserve well-exposed AI renders & photos without crushing dark blues/woods into black
    const needsContrastBoost = span < 175;
    const effectiveLow = needsContrastBoost ? low * 0.65 : 0;
    const effectiveSpan = needsContrastBoost
      ? Math.max(64, Math.min(255, high + 14) - effectiveLow)
      : 255;

    const enhanced = new Uint8ClampedArray(data.length);
    const lumGrid = new Float32Array(totalPixels);
    const emissiveRaw = new Float32Array(totalPixels);
    const gain = needsContrastBoost ? 248 / effectiveSpan : 1.0;
    const sCurveStrength = kind === "ceiling"
      ? (needsContrastBoost ? 0.14 : 0.06)
      : kind === "countertop"
        ? 0.22
        : 0.14;

    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      const rIn = data[i];
      const gIn = data[i + 1];
      const bIn = data[i + 2];
      const origLum = Math.max(1, 0.299 * rIn + 0.587 * gIn + 0.114 * bIn);

      let r = rIn;
      let g = gIn;
      let b = bIn;

      if (kind === "ceiling") {
        // Hue-preserving luminance curve with gentle shadow lift so navy/walnut stays vibrant (never crushed black)
        const stretchedLum = Math.max(0, Math.min(1, ((origLum - effectiveLow) * gain) / 255));
        const shadowLifted = Math.pow(stretchedLum, 0.92);
        const curvedLum = Math.max(
          0,
          Math.min(1, shadowLifted + sCurveStrength * Math.sin(shadowLifted * Math.PI * 2) * -0.18),
        );
        const targetLum = Math.max(origLum * 0.96, curvedLum * 255);
        const ratio = Math.min(1.85, targetLum / origLum);
        r = clampByte(rIn * ratio);
        g = clampByte(gIn * ratio);
        b = clampByte(bIn * ratio);
      } else {
        [r, g, b] = mapSurfacePixelColor(rIn, gIn, bIn, low, span, sCurveStrength);
      }

      enhanced[i] = r;
      enhanced[i + 1] = g;
      enhanced[i + 2] = b;
      enhanced[i + 3] = 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumGrid[p] = lum;

      // Capture genuine bright LED coves / downlights cleanly
      if (kind === "ceiling") {
        const glowStrength = lum > 226 ? Math.min(1, (lum - 226) / 29) : 0;
        emissiveRaw[p] = glowStrength;
      }
    }

    // Smooth heightfield for clean architectural vertex displacement (zero jagged spikes)
    const smoothedLum = smoothField(lumGrid, w, h, kind === "ceiling" ? 6 : 2);
    const smoothedGlow =
      kind === "ceiling" ? smoothField(emissiveRaw, w, h, 3) : emissiveRaw;

    const outData = imgData.data;
    const bumpData = bumpCtx.createImageData(w, h);
    const normalData = normalCtx.createImageData(w, h);
    const dispData = dispCtx.createImageData(w, h);
    const roughData = roughCtx.createImageData(w, h);
    const emissiveData = emissiveCtx ? emissiveCtx.createImageData(w, h) : null;

    const bPx = bumpData.data;
    const nPx = normalData.data;
    const dPx = dispData.data;
    const rPx = roughData.data;
    const ePx = emissiveData?.data || null;

    const sharpWeight = kind === "ceiling" ? 0.24 : kind === "countertop" ? 0.42 : 0.28;
    const normalStrength = kind === "ceiling" ? 1.75 : 2.0;

    for (let y = 0; y < h; y++) {
      const ym1 = y > 0 ? y - 1 : 0;
      const yp1 = y < h - 1 ? y + 1 : h - 1;
      const nyEdge = Math.min(y, h - 1 - y) / Math.max(1, h * 0.035);
      for (let x = 0; x < w; x++) {
        const xm1 = x > 0 ? x - 1 : 0;
        const xp1 = x < w - 1 ? x + 1 : w - 1;
        const nxEdge = Math.min(x, w - 1 - x) / Math.max(1, w * 0.035);
        const edgeLock = kind === "ceiling" ? Math.min(1, Math.min(nxEdge, nyEdge)) : 1;

        const p = y * w + x;
        const i = p * 4;

        const cL = lumGrid[p];
        const avgNeighborLum =
          (lumGrid[ym1 * w + x] +
            lumGrid[yp1 * w + x] +
            lumGrid[y * w + xm1] +
            lumGrid[y * w + xp1]) *
          0.25;
        const detail = cL - avgNeighborLum;

        // Subtle interior ceiling bounce lift (zero dark cavity crushing!)
        const surfaceLift = kind === "ceiling" ? 1.04 : 1.0;

        outData[i] = clampByte((enhanced[i] + detail * sharpWeight) * surfaceLift);
        outData[i + 1] = clampByte((enhanced[i + 1] + detail * sharpWeight) * surfaceLift);
        outData[i + 2] = clampByte((enhanced[i + 2] + detail * sharpWeight) * surfaceLift);
        outData[i + 3] = 255;

        // Bump map
        const edgeBoost = Math.min(48, Math.max(-48, detail * 1.4));
        const bumpVal = clampByte(cL * 0.72 + 128 * 0.28 + edgeBoost);
        bPx[i] = bumpVal;
        bPx[i + 1] = bumpVal;
        bPx[i + 2] = bumpVal;
        bPx[i + 3] = 255;

        // Smooth architectural vertex displacement height [0..255], anchored flush to 0 at wall edges
        const hRaw = smoothedLum[p] * 0.88 + lumGrid[p] * 0.12;
        const hVal = clampByte(hRaw * edgeLock);
        dPx[i] = hVal;
        dPx[i + 1] = hVal;
        dPx[i + 2] = hVal;
        dPx[i + 3] = 255;

        // Tangent-space Normal Map via Sobel gradients on heightfield
        const hL = (lumGrid[y * w + xm1] * 0.45 + smoothedLum[y * w + xm1] * 0.55) / 255;
        const hR = (lumGrid[y * w + xp1] * 0.45 + smoothedLum[y * w + xp1] * 0.55) / 255;
        const hU = (lumGrid[ym1 * w + x] * 0.45 + smoothedLum[ym1 * w + x] * 0.55) / 255;
        const hD = (lumGrid[yp1 * w + x] * 0.45 + smoothedLum[yp1 * w + x] * 0.55) / 255;
        let nx = (hL - hR) * normalStrength;
        let ny = (hU - hD) * normalStrength;
        let nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;
        nPx[i] = clampByte((nx * 0.5 + 0.5) * 255);
        nPx[i + 1] = clampByte((ny * 0.5 + 0.5) * 255);
        nPx[i + 2] = clampByte((nz * 0.5 + 0.5) * 255);
        nPx[i + 3] = 255;

        // Roughness map (matte plaster/paint finish with subtle satin sheen on moldings)
        const baseRough = kind === "countertop" ? 36 : kind === "ceiling" ? 158 : 110;
        const roughVal = clampByte(baseRough + Math.max(0, 170 - cL) * 0.35);
        rPx[i] = roughVal;
        rPx[i + 1] = roughVal;
        rPx[i + 2] = roughVal;
        rPx[i + 3] = 255;

        if (ePx) {
          // Soft indirect ambient room bounce floor (0.22) + crisp warm LED cove/downlight emission (1.0)
          const glow = Math.min(1, 0.22 + smoothedGlow[p] * 0.78);
          ePx[i] = clampByte(outData[i] * glow);
          ePx[i + 1] = clampByte(outData[i + 1] * glow);
          ePx[i + 2] = clampByte(outData[i + 2] * glow);
          ePx[i + 3] = 255;
        }
      }
    }

    colorCtx.putImageData(imgData, 0, 0);
    bumpCtx.putImageData(bumpData, 0, 0);
    normalCtx.putImageData(normalData, 0, 0);
    dispCtx.putImageData(dispData, 0, 0);
    roughCtx.putImageData(roughData, 0, 0);
    if (emissiveCtx && emissiveData) {
      emissiveCtx.putImageData(emissiveData, 0, 0);
    }

    if (kind === "ceiling") {
      const pixelDetected = analyzeCeilingPixels(outData, w, h);
      detectedBlueprint = aiBlueprint
        ? {
            ...pixelDetected,
            ...Object.fromEntries(
              Object.entries(aiBlueprint).filter(([, v]) => v !== undefined),
            ),
          }
        : pixelDetected;
    }
  }

  const configureTex = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS =
      kind === "countertop"
        ? THREE.MirroredRepeatWrapping
        : kind === "ceiling"
          ? THREE.ClampToEdgeWrapping
          : THREE.RepeatWrapping;
    tex.wrapT =
      kind === "countertop"
        ? THREE.MirroredRepeatWrapping
        : kind === "ceiling"
          ? THREE.ClampToEdgeWrapping
          : THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  };

  return {
    colorMap: configureTex(colorCanvas, true),
    bumpMap: configureTex(bumpCanvas, false),
    normalMap: configureTex(normalCanvas, false),
    displacementMap: configureTex(dispCanvas, false),
    emissiveMap: emissiveCanvas ? configureTex(emissiveCanvas, true) : undefined,
    roughnessMap: configureTex(roughCanvas, false),
    blueprint: detectedBlueprint,
  };
}

export interface CustomCeilingModelParams {
  ceilingGroup: THREE.Group;
  roomW: number;
  roomL: number;
  roomH: number;
  outerCeilW: number;
  outerCeilL: number;
  customTex: THREE.Texture;
  bumpTex?: THREE.Texture;
  normalTex?: THREE.Texture;
  displacementTex?: THREE.Texture;
  emissiveTex?: THREE.Texture;
  roughnessTex?: THREE.Texture;
  blueprint?: CustomCeilingBlueprint;
  lensWarmMat: THREE.Material;
  trimMat: THREE.Material;
  brassLampMat: THREE.Material;
}

/**
 * Keeps the exterior top roof of the house strictly default crisp white (#FAFBFC),
 * while building a genuine 3D sculpted interior ceiling (112x112 vertex displacement,
 * Sobel normal bevels, warm LED emissive coves, real perimeter drywall drop soffit &
 * crown molding, and warm architectural scene lights).
 */
export function buildCustomCeilingModel3D({
  ceilingGroup,
  roomW,
  roomL,
  roomH,
  outerCeilW,
  outerCeilL,
  customTex,
  bumpTex,
  normalTex,
  displacementTex,
  emissiveTex,
  roughnessTex,
  blueprint,
}: CustomCeilingModelParams): void {
  const spec = blueprint || DEFAULT_CEILING_BLUEPRINT;

  // 1. Exterior Roof Cap MUST stay default clean architectural white (#FAFBFC) from above
  const roofCapMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#FAFBFC"),
    roughness: 0.92,
  });
  const roofCapMesh = new THREE.Mesh(
    new THREE.BoxGeometry(outerCeilW, 1.2, outerCeilL),
    roofCapMat,
  );
  roofCapMesh.name = "roofCapMesh";
  roofCapMesh.position.set(0, roomH + 0.6, 0);
  roofCapMesh.receiveShadow = true;
  ceilingGroup.add(roofCapMesh);

  // 2. Interior 3D Sculpted Ceiling Surface (FrontSide facing DOWN into room ONLY)
  // Spans exact wall-to-wall interior ceiling dimensions (roomW x roomL) so every edge fits cleanly
  const innerW = Math.max(24, roomW);
  const innerL = Math.max(24, roomL);
  const reliefScale = Math.max(1.6, Math.min(2.4, (spec.reliefDepthInches || 3.2) * 0.55));

  const interiorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    map: customTex,
    normalMap: normalTex ?? null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    bumpMap: normalTex ? null : (bumpTex ?? customTex),
    bumpScale: 1.0,
    displacementMap: displacementTex ?? null,
    displacementScale: displacementTex ? reliefScale : 0,
    displacementBias: 0,
    emissive: emissiveTex ? new THREE.Color(0xfff6e8) : new THREE.Color(0x000000),
    emissiveMap: emissiveTex ?? null,
    emissiveIntensity: emissiveTex ? 0.95 : 0,
    roughnessMap: roughnessTex ?? null,
    roughness: 0.62,
    metalness: 0.02,
    // Strictly FrontSide with rotation.x = +PI/2 so it faces DOWN into the room and is invisible from above
    side: THREE.FrontSide,
  });

  const ceilGeo = new THREE.PlaneGeometry(innerW, innerL, 112, 112);
  const ceilMesh = new THREE.Mesh(ceilGeo, interiorMat);
  ceilMesh.name = "ceilMesh";
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.set(0, roomH - 0.05, 0);
  ceilMesh.receiveShadow = false;
  ceilMesh.castShadow = false;
  ceilMesh.renderOrder = 3;
  ceilingGroup.add(ceilMesh);

  // 3. Slim Architectural Crown Molding Trim tucked cleanly along wall-ceiling corners
  // (seals perimeter flush against all 4 walls without overlapping or cropping the ceiling pattern)
  const crownToneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#F8FAFC"),
    emissive: new THREE.Color("#F8FAFC"),
    emissiveIntensity: 0.12,
    roughness: 0.65,
    metalness: 0.02,
  });
  const crownW = 1.25;
  const crownH = 1.1;
  const crownStrips: Array<[number, number, number, number, number]> = [
    [roomW, crownH, crownW, 0, -roomL / 2 + crownW / 2],
    [roomW, crownH, crownW, 0, roomL / 2 - crownW / 2],
    [crownW, crownH, roomL - crownW * 2, -roomW / 2 + crownW / 2, 0],
    [crownW, crownH, roomL - crownW * 2, roomW / 2 - crownW / 2, 0],
  ];
  crownStrips.forEach(([sw, sh, sd, sx, sz]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), crownToneMat);
    m.position.set(sx, roomH - sh / 2 - 0.02, sz);
    ceilingGroup.add(m);
  });

  // 4. Optional Structural Timber Beams ONLY when explicitly timber_beams
  if (spec.style === "timber_beams") {
    const timberMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.primaryColor || "#6B4423"),
      bumpMap: bumpTex ?? null,
      bumpScale: 0.7,
      roughness: 0.72,
    });
    const count = Math.max(3, Math.min(5, spec.beamCount || 4));
    for (let i = 0; i < count; i++) {
      const zPos = -innerL / 2 + (innerL / (count + 1)) * (i + 1);
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - 1, reliefScale * 1.4, 4.0),
        timberMat,
      );
      beam.position.set(0, roomH - (reliefScale * 1.4) / 2 - 0.05, zPos);
      beam.castShadow = false;
      ceilingGroup.add(beam);
    }
  }

  // 5. Realistic Interior Lighting: wide soft floor-bounce fill illuminating the ceiling evenly
  // plus gentle warm downlight glow from the ceiling field itself
  const roomBounceLight = new THREE.PointLight(0xfffaf2, 0.95, Math.max(roomW, roomL) * 2.4, 0.9);
  roomBounceLight.position.set(0, roomH * 0.42, 0);
  ceilingGroup.add(roomBounceLight);

  const lightGrid = [
    { x: -roomW * 0.25, z: -roomL * 0.25, intensity: 0.42 },
    { x: roomW * 0.25, z: -roomL * 0.25, intensity: 0.42 },
    { x: -roomW * 0.25, z: roomL * 0.25, intensity: 0.42 },
    { x: roomW * 0.25, z: roomL * 0.25, intensity: 0.42 },
    { x: 0, z: 0, intensity: 0.5 },
  ];
  lightGrid.forEach((l) => {
    const pt = new THREE.PointLight(0xfff4e0, l.intensity, 180, 1.1);
    pt.position.set(l.x, roomH - 12, l.z);
    ceilingGroup.add(pt);
  });
}
