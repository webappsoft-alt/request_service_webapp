import * as THREE from "three";

// Global texture cache to prevent repeated CPU canvas rasterization and GPU re-uploads
const textureCache = new Map<string, any>();

let brushedMetalTextures: {
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} | null = null;

/** Fine, directional grain for brushed stainless surfaces. */
export function createBrushedMetalTextures(): {
  bumpMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  if (brushedMetalTextures) return brushedMetalTextures;

  const size = 128;
  const bumpData = new Uint8Array(size * size * 4);
  const roughnessData = new Uint8Array(size * size * 4);
  let seed = 0x5eed1234;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const writePixel = (data: Uint8Array, offset: number, value: number) => {
    const channel = Math.max(0, Math.min(255, Math.round(value)));
    data[offset] = channel;
    data[offset + 1] = channel;
    data[offset + 2] = channel;
    data[offset + 3] = 255;
  };

  for (let y = 0; y < size; y++) {
    const streak = (random() - 0.5) * 24;
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      writePixel(bumpData, offset, 128 + streak + (random() - 0.5) * 8);
      writePixel(roughnessData, offset, 232 + streak * 0.7 + (random() - 0.5) * 10);
    }
  }

  const makeTexture = (data: Uint8Array) => {
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(6, 6);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  };

  brushedMetalTextures = {
    bumpMap: makeTexture(bumpData),
    roughnessMap: makeTexture(roughnessData),
  };
  return brushedMetalTextures;
}

/**
 * Procedurally generates a photorealistic wood plank flooring texture using HTML5 Canvas.
 */
export function createWoodFloorTexture(baseColorHex = "#D4B996"): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cacheKey = `wood_floor_${baseColorHex}`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey)!;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 1024;
  roughCanvas.height = 1024;
  const roughCtx = roughCanvas.getContext("2d");

  if (!ctx || !roughCtx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return { map: fallback, roughnessMap: fallback };
  }

  // Base fill
  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 1024, 1024);

  roughCtx.fillStyle = "#888888";
  roughCtx.fillRect(0, 0, 1024, 1024);

  const numRows = 16;
  const rowHeight = 1024 / numRows;
  const plankWidth = 256;

  for (let r = 0; r < numRows; r++) {
    const y = r * rowHeight;
    const rowOffset = (r % 2) * (plankWidth / 2);

    for (let x = -plankWidth; x < 1024 + plankWidth; x += plankWidth) {
      const px = x + rowOffset;

      // Slight plank shade variation (warm wood tones)
      const shadeVariation = (Math.random() - 0.5) * 16;
      ctx.fillStyle = shadeVariation > 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(px, y, plankWidth, rowHeight);

      // Wood grain lines
      ctx.strokeStyle = "rgba(70, 45, 20, 0.07)";
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gy = y + Math.random() * rowHeight;
        ctx.beginPath();
        ctx.moveTo(px, gy);
        ctx.bezierCurveTo(
          px + plankWidth * 0.3,
          gy + (Math.random() - 0.5) * 4,
          px + plankWidth * 0.7,
          gy + (Math.random() - 0.5) * 4,
          px + plankWidth,
          gy
        );
        ctx.stroke();
      }

      // Plank outline / Bevel seam
      ctx.strokeStyle = "rgba(40, 25, 10, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(px, y, plankWidth, rowHeight);

      // Roughness seam
      roughCtx.strokeStyle = "#ffffff";
      roughCtx.lineWidth = 3;
      roughCtx.strokeRect(px, y, plankWidth, rowHeight);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  const result = { map, roughnessMap };
  textureCache.set(cacheKey, result);
  return result;
}

/**
 * Procedurally generates a subway tile backsplash pattern with subtle 3D grout lines.
 */
export function createSubwayTileTexture(baseColorHex = "#ffffff"): THREE.CanvasTexture {
  const cacheKey = `subway_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Grout background (soft light grey)
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, 0, 1024, 1024);

  const rows = 20;
  const rowHeight = 1024 / rows;
  const tileWidth = 102.4;
  const grout = 3;

  for (let r = 0; r < rows; r++) {
    const y = r * rowHeight;
    const offset = (r % 2) * (tileWidth / 2);

    for (let x = -tileWidth; x < 1024 + tileWidth; x += tileWidth) {
      const tx = x + offset;

      // Glossy subway tile with dynamic color tint
      ctx.fillStyle = baseColorHex;
      ctx.fillRect(tx + grout, y + grout, tileWidth - grout * 2, rowHeight - grout * 2);

      // Subtle bevel highlight
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + grout + 1, y + grout + 1, tileWidth - grout * 2 - 2, rowHeight - grout * 2 - 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates a subtle Calacatta marble / quartz texture with organic veining.
 */
export function createMarbleTexture(baseColorHex = "#F1F0EA"): THREE.CanvasTexture {
  const cacheKey = `marble_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Soft gold / gray organic veins
  ctx.strokeStyle = "rgba(160, 140, 110, 0.22)";
  ctx.lineWidth = 4;
  ctx.filter = "blur(2px)";

  for (let v = 0; v < 5; v++) {
    ctx.beginPath();
    let cx = Math.random() * 1024;
    let cy = 0;
    ctx.moveTo(cx, cy);

    while (cy < 1024) {
      cx += (Math.random() - 0.48) * 80;
      cy += Math.random() * 90 + 30;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  ctx.filter = "none";
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates a French herringbone parquet oak floor texture.
 */
export function createHerringboneFloorTexture(baseColorHex = "#C8A97E"): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cacheKey = `herringbone_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 1024;
  roughCanvas.height = 1024;
  const roughCtx = roughCanvas.getContext("2d");

  if (!ctx || !roughCtx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return { map: fallback, roughnessMap: fallback };
  }

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 1024, 1024);
  roughCtx.fillStyle = "#888888";
  roughCtx.fillRect(0, 0, 1024, 1024);

  const slatW = 128;
  const slatH = 32;

  ctx.save();
  ctx.translate(512, 512);
  ctx.rotate(Math.PI / 4);
  ctx.translate(-768, -768);

  for (let y = 0; y < 1536; y += slatH * 2) {
    for (let x = 0; x < 1536; x += slatW) {
      // Horizontal slat
      const shadeA = (Math.random() - 0.5) * 20;
      ctx.fillStyle = shadeA > 0 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(x, y, slatW, slatH);
      ctx.strokeStyle = "rgba(45, 25, 10, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, slatW, slatH);

      // Interlocking vertical slat
      const shadeB = (Math.random() - 0.5) * 20;
      ctx.fillStyle = shadeB > 0 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(x + slatW - slatH, y + slatH, slatH, slatW);
      ctx.strokeRect(x + slatW - slatH, y + slatH, slatH, slatW);
    }
  }
  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  const result = { map, roughnessMap };
  textureCache.set(cacheKey, result);
  return result;
}

/**
 * Procedurally generates architectural hexagon slate tiles.
 */
export function createHexagonTileTexture(baseColorHex = "#334155"): THREE.CanvasTexture {
  const cacheKey = `hex_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Grout color
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, 0, 1024, 1024);

  const size = 64;
  const h = size * Math.sqrt(3);
  const w = size * 2;

  const drawHex = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = baseColorHex;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  for (let y = -h; y < 1024 + h; y += h) {
    let row = Math.round(y / h);
    let xOffset = (row % 2) * (size * 1.5);
    for (let x = -w; x < 1024 + w; x += size * 3) {
      drawHex(x + xOffset, y, size - 3);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates Venetian speckled Terrazzo texture.
 */
export function createTerrazzoTexture(baseColorHex = "#EDE8DF"): THREE.CanvasTexture {
  const cacheKey = `terrazzo_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 1024, 1024);

  const chipColors = ["#334155", "#94A3B8", "#B86B53", "#5C3A21", "#D4AF37", "#FFFFFF", "#64748B"];

  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const radius = Math.random() * 8 + 3;
    const color = chipColors[Math.floor(Math.random() * chipColors.length)];

    ctx.fillStyle = color;
    ctx.beginPath();
    const sides = Math.floor(Math.random() * 4) + 3;
    for (let s = 0; s < sides; s++) {
      const angle = ((Math.PI * 2) / sides) * s + Math.random() * 0.4;
      const r = radius * (0.7 + Math.random() * 0.6);
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates French black & white checkered marble floor.
 */
export function createCheckerboardFloorTexture(): THREE.CanvasTexture {
  const cacheKey = `checkerboard`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const tileSize = 128;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const isBlack = (r + c) % 2 === 1;
      ctx.fillStyle = isBlack ? "#18181B" : "#F8FAFC";
      ctx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
      ctx.strokeStyle = "rgba(100,116,139,0.3)";
      ctx.lineWidth = 2;
      ctx.strokeRect(c * tileSize, r * tileSize, tileSize, tileSize);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates polished modern architectural concrete floor.
 */
export function createConcreteFloorTexture(baseColorHex = "#94A3B8"): THREE.CanvasTexture {
  const cacheKey = `concrete_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle trowel float noise marks
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const w = Math.random() * 200 + 50;
    const h = Math.random() * 40 + 10;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)";
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4ft expansion control joints
  ctx.strokeStyle = "rgba(0,0,0,0.2)";
  ctx.lineWidth = 2;
  for (let p = 256; p < 1024; p += 256) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates vertical fluted 3D wood slat texture.
 */
export function createSlatWoodTexture(baseColorHex = "#8B5A2B"): THREE.CanvasTexture {
  const cacheKey = `slat_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#1E293B"; // Dark backing groove
  ctx.fillRect(0, 0, 512, 512);

  const slatW = 16;
  const gap = 8;
  const pitch = slatW + gap;

  for (let x = 0; x < 512; x += pitch) {
    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, "#5C3A21");
    grad.addColorStop(0.3, baseColorHex);
    grad.addColorStop(0.7, baseColorHex);
    grad.addColorStop(1, "#3E2714");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, 512);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 2);
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates horizontal shiplap wall planks with nickel-gap shadow seams.
 */
export function createShiplapTexture(baseColorHex = "#F8FAFC"): THREE.CanvasTexture {
  const cacheKey = `shiplap_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64; // 8 planks
  for (let y = 0; y < 512; y += plankH) {
    // Subtle gradient for plank depth
    const grad = ctx.createLinearGradient(0, y, 0, y + plankH);
    grad.addColorStop(0, "rgba(255,255,255,0.15)");
    grad.addColorStop(0.9, "rgba(0,0,0,0.02)");
    grad.addColorStop(1, "rgba(0,0,0,0.22)"); // Nickel gap shadow
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, plankH);

    // Dark shadowline groove
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates painted exposed architectural brick wall.
 */
export function createBrickWallTexture(baseColorHex = "#F1F0EA"): THREE.CanvasTexture {
  const cacheKey = `brick_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Mortar background
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, 0, 512, 512);

  const brickH = 32;
  const brickW = 80;
  const mortar = 4;

  for (let y = 0; y < 512; y += brickH) {
    const row = Math.floor(y / brickH);
    const offset = (row % 2) * (brickW / 2);

    for (let x = -brickW; x < 512 + brickW; x += brickW) {
      const grad = ctx.createLinearGradient(x + offset, y, x + offset, y + brickH);
      grad.addColorStop(0, baseColorHex);
      grad.addColorStop(1, "rgba(0,0,0,0.08)");
      ctx.fillStyle = baseColorHex;
      ctx.fillRect(x + offset + mortar, y + mortar, brickW - mortar * 2, brickH - mortar * 2);

      // Subtle brick texture noise
      ctx.fillStyle = "rgba(0,0,0,0.05)";
      ctx.fillRect(x + offset + mortar + 4, y + mortar + 3, brickW - mortar * 2 - 8, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates Venetian textured burnished plaster wall.
 */
export function createVenetianPlasterTexture(baseColorHex = "#E8E4DD"): THREE.CanvasTexture {
  const cacheKey = `plaster_${baseColorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, 512, 512);

  // Multi-directional troweled plaster marks
  for (let i = 0; i < 180; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const rx = Math.random() * 90 + 30;
    const ry = Math.random() * 40 + 15;
    const angle = (Math.random() - 0.5) * Math.PI;

    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates framed modern canvas art paintings.
 */
export function createCanvasArtTexture(
  style: "abstract" | "landscape" | "bauhaus" | "botanical" | "terracotta" | "fluted_ceramic" | string = "abstract"
): THREE.CanvasTexture {
  const cacheKey = `art_${style}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  if (style === "landscape" || style === "botanical") {
    // Earthen botanical rolling hills and mist
    const bg = ctx.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, "#F5F0E6");
    bg.addColorStop(0.5, "#E6DFC8");
    bg.addColorStop(1, "#D4C7AA");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 1024);

    // Deep sage & forest hills
    const hills = [
      { y: 600, color: "#8E9F94" },
      { y: 720, color: "#546C4F" },
      { y: 840, color: "#2E4438" },
      { y: 920, color: "#1B2E24" },
    ];
    hills.forEach((h) => {
      ctx.fillStyle = h.color;
      ctx.beginPath();
      ctx.moveTo(0, 1024);
      ctx.lineTo(0, h.y);
      ctx.bezierCurveTo(300, h.y - 80, 700, h.y + 60, 1024, h.y - 40);
      ctx.lineTo(1024, 1024);
      ctx.closePath();
      ctx.fill();
    });

    // Terracotta sun
    ctx.fillStyle = "#B86B53";
    ctx.beginPath();
    ctx.arc(320, 360, 110, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "terracotta") {
    // Mediterranean warm sun, terracotta pottery & arches
    ctx.fillStyle = "#F3EDE2";
    ctx.fillRect(0, 0, 1024, 1024);

    // Terracotta large arch
    ctx.fillStyle = "#C86A4B";
    ctx.beginPath();
    ctx.arc(512, 480, 240, Math.PI, 0);
    ctx.lineTo(752, 920);
    ctx.lineTo(272, 920);
    ctx.closePath();
    ctx.fill();

    // Warm ochre inner arch
    ctx.fillStyle = "#D99B52";
    ctx.beginPath();
    ctx.arc(512, 540, 150, Math.PI, 0);
    ctx.lineTo(662, 920);
    ctx.lineTo(362, 920);
    ctx.closePath();
    ctx.fill();

    // Terracotta sun sphere
    ctx.fillStyle = "#93432A";
    ctx.beginPath();
    ctx.arc(512, 300, 70, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "fluted_ceramic") {
    // Minimalist fluted sculptural curves
    ctx.fillStyle = "#ECE9E2";
    ctx.fillRect(0, 0, 1024, 1024);

    // Fluted vertical columns
    const colW = 32;
    for (let x = 200; x <= 800; x += colW) {
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0, "#D5D0C5");
      g.addColorStop(0.5, "#F7F5F0");
      g.addColorStop(1, "#BDB8AC");
      ctx.fillStyle = g;
      ctx.fillRect(x, 260, colW - 4, 520);
    }

    // Modern floating charcoal circle
    ctx.strokeStyle = "#383634";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(512, 512, 320, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === "bauhaus") {
    // Bold Bauhaus geometric composition
    ctx.fillStyle = "#FAF7EE";
    ctx.fillRect(0, 0, 1024, 1024);

    // Deep cobalt circle
    ctx.fillStyle = "#003F7D";
    ctx.beginPath();
    ctx.arc(420, 520, 260, 0, Math.PI * 2);
    ctx.fill();

    // Terracotta arch
    ctx.fillStyle = "#B86B53";
    ctx.beginPath();
    ctx.arc(620, 480, 180, Math.PI, 0);
    ctx.lineTo(800, 860);
    ctx.lineTo(440, 860);
    ctx.closePath();
    ctx.fill();

    // Charcoal linear balance
    ctx.fillStyle = "#18181B";
    ctx.fillRect(200, 680, 640, 22);
    ctx.fillRect(360, 240, 24, 520);
  } else {
    // Modern Minimalist Abstract Composition (Rich Terracotta, Slate Navy, Bone, Arc)
    ctx.fillStyle = "#FDFBF7";
    ctx.fillRect(0, 0, 1024, 1024);

    // Warm organic terracotta amber form
    ctx.fillStyle = "#D97706";
    ctx.beginPath();
    ctx.ellipse(440, 480, 260, 180, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Deep architectural charcoal navy circle
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(620, 560, 170, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted layered warm bone oval
    ctx.fillStyle = "#E2E8F0";
    ctx.beginPath();
    ctx.ellipse(360, 600, 140, 90, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping fine black balance arc
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(512, 512, 340, 0.35, 2.75);
    ctx.stroke();
  }

  // Canvas fine linen texture overlay
  ctx.strokeStyle = "rgba(0,0,0,0.03)";
  ctx.lineWidth = 1;
  for (let l = 0; l < 1024; l += 8) {
    ctx.beginPath();
    ctx.moveTo(l, 0);
    ctx.lineTo(l, 1024);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates a photorealistic reflective mirror glass texture.
 * Incorporates room illumination gradient, high-specular sheen, diagonal reflection beams,
 * and beveled prism perimeter highlights so mirrors look unmistakably like genuine reflective glass.
 */
export function createMirrorGlassTexture(shape: "round" | "rect" = "round"): THREE.CanvasTexture {
  const cacheKey = `mirror_glass_v3_${shape}`;
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey)!;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return fallback;
  }

  // 1. Signature Mirror Shade: Authentic Mercury-Silver & Sky-Blue Room Horizon
  // In genuine mirrors, the top reflects sky/ceiling daylight, the horizon catches room mid-tones,
  // and the lower section reflects darker floor interior space.
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  baseGrad.addColorStop(0.0, "#C9DFEE"); // Cool sky-blue ceiling reflection
  baseGrad.addColorStop(0.32, "#D8EBF7"); // Crisp specular silver sheen
  baseGrad.addColorStop(0.48, "#B4D0E3"); // Soft room horizon transition
  baseGrad.addColorStop(0.55, "#8DAFBF"); // Room interior horizon depth line
  baseGrad.addColorStop(0.78, "#6E90A2"); // Floor ambient reflection
  baseGrad.addColorStop(1.0, "#567687"); // Base ground shadow
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // 2. Silver-Cyan Specular Center Sheen & Subtle Outer Vignette Depth
  const roomGlow = ctx.createRadialGradient(512, 460, 40, 512, 512, 560);
  roomGlow.addColorStop(0.0, "rgba(255, 255, 255, 0.45)");
  roomGlow.addColorStop(0.4, "rgba(224, 242, 254, 0.25)");
  roomGlow.addColorStop(0.8, "rgba(186, 230, 253, 0.10)");
  roomGlow.addColorStop(1.0, "rgba(30, 58, 77, 0.28)"); // Perimeter glass vignette
  ctx.fillStyle = roomGlow;
  ctx.fillRect(0, 0, 1024, 1024);

  // 3. Diagonal High-Gloss Glass Reflection Glare Beams (Characteristic 3D Glass Sheen)
  ctx.save();
  ctx.translate(512, 512);
  ctx.rotate(-Math.PI / 4.5); // ~40-degree diagonal reflection angle

  // Broad soft ambient light beam
  const broadBeam = ctx.createLinearGradient(-300, 0, 300, 0);
  broadBeam.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
  broadBeam.addColorStop(0.3, "rgba(255, 255, 255, 0.15)");
  broadBeam.addColorStop(0.5, "rgba(255, 255, 255, 0.35)");
  broadBeam.addColorStop(0.7, "rgba(255, 255, 255, 0.15)");
  broadBeam.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = broadBeam;
  ctx.fillRect(-300, -800, 600, 1600);

  // Primary sharp glass reflection beam (Bold, crisp white ribbon!)
  const sharpBeam = ctx.createLinearGradient(-70, 0, 70, 0);
  sharpBeam.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
  sharpBeam.addColorStop(0.3, "rgba(255, 255, 255, 0.65)");
  sharpBeam.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
  sharpBeam.addColorStop(0.7, "rgba(255, 255, 255, 0.65)");
  sharpBeam.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = sharpBeam;
  ctx.fillRect(-70, -800, 140, 1600);

  // Secondary parallel crisp accent streak
  const accentBeam = ctx.createLinearGradient(130, 0, 180, 0);
  accentBeam.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
  accentBeam.addColorStop(0.5, "rgba(255, 255, 255, 0.70)");
  accentBeam.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = accentBeam;
  ctx.fillRect(130, -800, 50, 1600);

  ctx.restore();

  // 4. Brilliant Hot-Spot Specular Flare (Top-left spotlight glint)
  const starX = 300;
  const starY = 280;
  const flare = ctx.createRadialGradient(starX, starY, 2, starX, starY, 110);
  flare.addColorStop(0.0, "rgba(255, 255, 255, 0.98)");
  flare.addColorStop(0.2, "rgba(255, 255, 255, 0.85)");
  flare.addColorStop(0.5, "rgba(224, 242, 254, 0.35)");
  flare.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(starX, starY, 110, 0, Math.PI * 2);
  ctx.fill();

  // 5. Beveled Prism Perimeter Edge (1-inch luxury beveled glass border)
  if (shape === "round") {
    // Outer beveled refraction ring
    const bevelGrad = ctx.createLinearGradient(160, 160, 860, 860);
    bevelGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.95)"); // Top-left high specular chamfer
    bevelGrad.addColorStop(0.3, "rgba(186, 230, 253, 0.70)"); // Sky-blue refraction
    bevelGrad.addColorStop(0.7, "rgba(71, 102, 122, 0.50)");
    bevelGrad.addColorStop(1.0, "rgba(30, 48, 60, 0.85)"); // Bottom-right refraction groove shadow
    ctx.strokeStyle = bevelGrad;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(512, 512, 476, 0, Math.PI * 2);
    ctx.stroke();

    // Inner fine bevel highlight line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.80)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(512, 512, 460, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Rectangular Beveled Edge Perimeter
    const rectBevel = ctx.createLinearGradient(0, 0, 1024, 1024);
    rectBevel.addColorStop(0.0, "rgba(255, 255, 255, 0.95)");
    rectBevel.addColorStop(0.3, "rgba(186, 230, 253, 0.65)");
    rectBevel.addColorStop(0.7, "rgba(71, 102, 122, 0.5)");
    rectBevel.addColorStop(1.0, "rgba(30, 48, 60, 0.8)");
    ctx.strokeStyle = rectBevel;
    ctx.lineWidth = 20;
    ctx.strokeRect(20, 20, 984, 984);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates authentic, rich countertop textures:
 * Calacatta Gold veined marble, Carrara mist, Nero Marquina lightning veins,
 * Walnut butcher block planking, Venetian terrazzo aggregates, Industrial concrete,
 * and Emerald quartzite crystals.
 */
export function createCountertopTexture(
  designId = "calacatta_gold",
  colorHex = "#F1F0EA"
): THREE.CanvasTexture {
  const cacheKey = `countertop_${designId}_${colorHex}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  if (!ctx) return new THREE.CanvasTexture(canvas);

  const design = (designId || "").toLowerCase().replace(/[-_\s]/g, "");
  const normColor = (colorHex || "").toLowerCase();

  // Helper: Draw smooth organic flowing bezier vein across the slab
  const drawFlowingVein = (
    pts: Array<[number, number]>,
    outerStroke: string,
    outerW: number,
    coreStroke: string,
    coreW: number
  ) => {
    if (pts.length < 2) return;
    // Outer halo / feathered translucent vein
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    ctx.strokeStyle = outerStroke;
    ctx.lineWidth = outerW;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    // Inner vivid core
    if (coreW > 0) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      ctx.strokeStyle = coreStroke;
      ctx.lineWidth = coreW;
      ctx.stroke();
    }
  };

  if (design.includes("nero") || design.includes("black") || normColor === "#1e293b" || normColor === "#141b26") {
    // 1. NERO MARQUINA: Obsidian velvet black with striking ice-white & silver lightning fractures
    ctx.fillStyle = "#101620";
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle clouding
    for (let i = 0; i < 5; i++) {
      const grad = ctx.createRadialGradient(200 + i * 180, 150 + i * 160, 40, 200 + i * 180, 150 + i * 160, 400);
      grad.addColorStop(0, "rgba(28, 38, 56, 0.45)");
      grad.addColorStop(1, "rgba(16, 22, 32, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);
    }

    // Bold primary lightning veins
    const lightningA: Array<[number, number]> = [
      [-20, 180], [180, 260], [320, 220], [520, 480], [680, 440], [860, 720], [1050, 820]
    ];
    drawFlowingVein(lightningA, "rgba(200, 230, 255, 0.4)", 22, "rgba(255, 255, 255, 0.95)", 9);

    const lightningB: Array<[number, number]> = [
      [220, -20], [380, 200], [580, 280], [740, 560], [920, 620], [1050, 940]
    ];
    drawFlowingVein(lightningB, "rgba(180, 215, 245, 0.35)", 18, "rgba(255, 255, 255, 0.92)", 7);

    // Fine branching crackle tributaries
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 3.5;
    for (const [sx, sy, dx, dy] of [
      [320, 220, 460, 120], [520, 480, 420, 680], [680, 440, 840, 360], [380, 200, 260, 380]
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo((sx + dx) / 2 + 15, (sy + dy) / 2 - 15);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
  } else if (design.includes("butcher") || design.includes("wood") || normColor === "#854d0e" || normColor === "#c29562") {
    // 2. WALNUT BUTCHER BLOCK: Distinct parallel staggered hardwood planks with rich grain lines
    ctx.fillStyle = colorHex || "#854D0E";
    ctx.fillRect(0, 0, 1024, 1024);

    const numPlanks = 9;
    const plankH = 1024 / numPlanks;
    const plankTones = [
      "#754215", "#8C541D", "#66350E", "#9A6023", "#7D4818", "#87501B", "#6E3B10", "#945A21", "#784517"
    ];

    for (let p = 0; p < numPlanks; p++) {
      const py = p * plankH;
      ctx.fillStyle = plankTones[p % plankTones.length];
      ctx.fillRect(0, py, 1024, plankH);

      // Wood grain lines within plank
      for (let g = 0; g < 7; g++) {
        const gy = py + (plankH / 8) * (g + 1);
        ctx.strokeStyle = g % 2 === 0 ? "rgba(40, 18, 5, 0.28)" : "rgba(255, 215, 160, 0.16)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(340, gy + (g % 2 === 0 ? 5 : -5), 680, gy + (g % 2 === 0 ? -4 : 6), 1024, gy);
        ctx.stroke();
      }

      // Staggered butt end joints
      const jointX = ((p * 370 + 210) % 800) + 100;
      ctx.strokeStyle = "rgba(25, 10, 2, 0.75)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(jointX, py);
      ctx.lineTo(jointX, py + plankH);
      ctx.stroke();

      // Deep dark chamfer groove between planks
      ctx.strokeStyle = "rgba(20, 8, 2, 0.85)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(1024, py);
      ctx.stroke();
    }
  } else if (design.includes("terrazzo") || normColor === "#e2ddd5" || normColor === "#ede8df") {
    // 3. VENETIAN TERRAZZO: Oatmeal matrix with large bold colorful mineral aggregate chips
    ctx.fillStyle = colorHex || "#E6E1D8";
    ctx.fillRect(0, 0, 1024, 1024);

    const chipColors = [
      "#C25E3E", "#D97757", "#4A705B", "#324A3E", "#2B3545", "#E89B38",
      "#B07830", "#FFFFFF", "#8C482A", "#687D8E", "#D6C7B2"
    ];

    // Large polygonal and oval aggregate chips (clearly visible from 3D distance!)
    for (let c = 0; c < 260; c++) {
      ctx.fillStyle = chipColors[c % chipColors.length];
      const cx = (c * 67 + (c % 7) * 91) % 1024;
      const cy = (c * 113 + (c % 11) * 73) % 1024;
      const cr = (c % 9) + 8; // 8px to 17px radius
      const rot = (c * 0.45);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, cr * 1.5, cr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Medium & small specks
    for (let s = 0; s < 450; s++) {
      ctx.fillStyle = chipColors[(s * 3) % chipColors.length];
      const sx = (s * 43 + 37) % 1024;
      const sy = (s * 89 + 19) % 1024;
      const sr = (s % 4) + 3;
      ctx.fillRect(sx, sy, sr, sr);
    }
  } else if (design.includes("concrete") || design.includes("slate") || normColor === "#64748b" || normColor === "#d8d6d2") {
    // 4. INDUSTRIAL CONCRETE SLATE: Mottled troweled slate finish with rich surface movement
    ctx.fillStyle = colorHex || "#64748B";
    ctx.fillRect(0, 0, 1024, 1024);

    // Broad trowel sweep gradients
    for (let i = 0; i < 7; i++) {
      const grad = ctx.createRadialGradient(
        150 + i * 140, 200 + i * 120, 50,
        150 + i * 140, 200 + i * 120, 480
      );
      grad.addColorStop(0, i % 2 === 0 ? "rgba(255, 255, 255, 0.18)" : "rgba(30, 41, 59, 0.22)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);
    }

    // Trowel stroke arcs
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(420, 600, 360, -0.6, 0.9);
    ctx.stroke();

    ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
    ctx.lineWidth = 32;
    ctx.beginPath();
    ctx.arc(680, 380, 420, 1.8, 3.2);
    ctx.stroke();
  } else if (design.includes("emerald") || normColor === "#1b4d3e") {
    // 5. EMERALD LUXURY QUARTZITE: Deep jewel green with bold luminous crystalline gold & seafoam veins
    ctx.fillStyle = "#153E32";
    ctx.fillRect(0, 0, 1024, 1024);

    // Rich translucent emerald depth clouding
    for (let i = 0; i < 5; i++) {
      const grad = ctx.createRadialGradient(
        220 + i * 170, 180 + i * 160, 40,
        220 + i * 170, 180 + i * 160, 420
      );
      grad.addColorStop(0, "rgba(30, 88, 70, 0.55)");
      grad.addColorStop(1, "rgba(15, 50, 40, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);
    }

    // Primary Bold Gold Ribbon 1 (Sweeping across diagonally, matching preview card)
    const goldVein1: Array<[number, number]> = [
      [-30, 320], [180, 240], [380, 360], [580, 290], [780, 440], [980, 380], [1060, 460]
    ];
    drawFlowingVein(goldVein1, "rgba(212, 175, 55, 0.55)", 24, "rgba(247, 219, 114, 0.98)", 10);

    // Primary Bold Gold Ribbon 2 (Lower sweeping curve)
    const goldVein2: Array<[number, number]> = [
      [-20, 680], [220, 610], [460, 720], [680, 650], [890, 780], [1050, 720]
    ];
    drawFlowingVein(goldVein2, "rgba(212, 175, 55, 0.5)", 20, "rgba(245, 215, 110, 0.95)", 8);

    // Crystalline Seafoam / Mint Wave Ribbon (Intertwining with gold)
    const mintVein1: Array<[number, number]> = [
      [80, -30], [260, 180], [440, 480], [620, 560], [840, 820], [980, 1060]
    ];
    drawFlowingVein(mintVein1, "rgba(167, 243, 208, 0.6)", 18, "rgba(230, 255, 245, 0.95)", 8);

    const mintVein2: Array<[number, number]> = [
      [-30, 120], [160, 160], [340, 100], [540, 190], [760, 130], [1050, 240]
    ];
    drawFlowingVein(mintVein2, "rgba(167, 243, 208, 0.55)", 16, "rgba(240, 255, 250, 0.92)", 7);

    // Brilliant white quartz fissure highlights
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 3.5;
    for (const [sx, sy, mx, my, ex, ey] of [
      [180, 240, 280, 210, 380, 230],
      [460, 720, 560, 690, 680, 710],
      [440, 480, 520, 430, 580, 450],
      [780, 440, 860, 390, 920, 430]
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    }
  } else if (design.includes("carrara") || normColor === "#e5e7eb" || normColor === "#e8e7e4") {
    // 6. CARRARA MIST: Crisp cool white with elegant smoky charcoal feather veining
    ctx.fillStyle = colorHex || "#F3F4F6";
    ctx.fillRect(0, 0, 1024, 1024);

    // Soft charcoal clouding
    for (let i = 0; i < 4; i++) {
      const grad = ctx.createRadialGradient(250 + i * 200, 200 + i * 180, 30, 250 + i * 200, 200 + i * 180, 400);
      grad.addColorStop(0, "rgba(100, 116, 139, 0.16)");
      grad.addColorStop(1, "rgba(243, 244, 246, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);
    }

    const smokeA: Array<[number, number]> = [
      [-30, 240], [220, 320], [440, 260], [680, 420], [880, 360], [1050, 520]
    ];
    drawFlowingVein(smokeA, "rgba(100, 116, 139, 0.45)", 22, "rgba(71, 85, 105, 0.85)", 9);

    const smokeB: Array<[number, number]> = [
      [140, -30], [280, 220], [520, 540], [740, 720], [960, 1060]
    ];
    drawFlowingVein(smokeB, "rgba(100, 116, 139, 0.4)", 18, "rgba(71, 85, 105, 0.8)", 7);

    const smokeC: Array<[number, number]> = [
      [-20, 680], [240, 620], [520, 780], [820, 720], [1050, 840]
    ];
    drawFlowingVein(smokeC, "rgba(100, 116, 139, 0.38)", 18, "rgba(71, 85, 105, 0.78)", 7);
  } else {
    // 7. CALACATTA GOLD QUARTZ (Default): Creamy warm white with rich gold & charcoal ribbons
    ctx.fillStyle = colorHex || "#F5F3ED";
    ctx.fillRect(0, 0, 1024, 1024);

    // Warm alabaster depth clouds
    for (let i = 0; i < 4; i++) {
      const grad = ctx.createRadialGradient(220 + i * 200, 180 + i * 190, 40, 220 + i * 200, 180 + i * 190, 420);
      grad.addColorStop(0, "rgba(224, 210, 190, 0.35)");
      grad.addColorStop(1, "rgba(245, 243, 237, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);
    }

    // Bold Primary Golden Amber Vein 1
    const calacattaGold1: Array<[number, number]> = [
      [-30, 260], [220, 180], [440, 340], [680, 280], [890, 460], [1060, 390]
    ];
    drawFlowingVein(calacattaGold1, "rgba(197, 148, 62, 0.55)", 24, "rgba(220, 172, 78, 0.96)", 11);

    // Bold Primary Golden Amber Vein 2
    const calacattaGold2: Array<[number, number]> = [
      [-20, 720], [260, 640], [520, 780], [760, 690], [1050, 820]
    ];
    drawFlowingVein(calacattaGold2, "rgba(197, 148, 62, 0.5)", 20, "rgba(215, 165, 72, 0.92)", 9);

    // Intertwining Slate Charcoal Breccia Vein
    const calacattaCharcoal: Array<[number, number]> = [
      [120, -30], [290, 240], [480, 420], [680, 620], [880, 860], [1020, 1060]
    ];
    drawFlowingVein(calacattaCharcoal, "rgba(82, 82, 91, 0.45)", 18, "rgba(63, 63, 70, 0.85)", 7);

    // Fine gold branching tendrils
    ctx.strokeStyle = "rgba(197, 148, 62, 0.85)";
    ctx.lineWidth = 3.5;
    for (const [sx, sy, mx, my, ex, ey] of [
      [220, 180, 320, 140, 420, 160],
      [440, 340, 540, 420, 620, 390],
      [680, 280, 780, 220, 860, 250],
      [520, 780, 620, 840, 710, 820]
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.0, 1.0);
  texture.anisotropy = 16;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}

/**
 * Procedurally generates an ultra-crisp, realistic outdoor landscape vista
 * (sunny blue sky, soft clouds, sun glow, distance rolling hills, lush green trees, garden lawn)
 * to show outside windows in 3D.
 */
export function createOutdoorVistaTexture(): THREE.CanvasTexture {
  const cacheKey = "outdoor_vista_panoramic";
  if (textureCache.has(cacheKey)) {
    return textureCache.get(cacheKey)!;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return fallback;
  }

  // 1. SKY GRADIENT: Deep blue to radiant sky blue to soft warm horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 560);
  skyGrad.addColorStop(0.0, "#0284c7"); // Deep clear sky blue
  skyGrad.addColorStop(0.35, "#38bdf8"); // Cerulean
  skyGrad.addColorStop(0.7, "#7dd3fc"); // Bright daylight sky
  skyGrad.addColorStop(0.92, "#bae6fd"); // Soft atmospheric haze
  skyGrad.addColorStop(1.0, "#fef08a"); // Warm sunlight horizon glow
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 600);

  // 2. SUNLIGHT FLARE & WARM HORIZON GLOW
  const sunGrad = ctx.createRadialGradient(820, 140, 10, 820, 140, 320);
  sunGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.95)");
  sunGrad.addColorStop(0.2, "rgba(254, 240, 138, 0.65)");
  sunGrad.addColorStop(0.5, "rgba(253, 224, 71, 0.25)");
  sunGrad.addColorStop(1.0, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 600);

  // 3. FLUFFY CUMULUS CLOUDS
  const drawCloud = (cx: number, cy: number, scale: number, opacity: number) => {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
    const puffs = [
      { ox: 0, oy: 0, r: 35 },
      { ox: 30, oy: -12, r: 45 },
      { ox: 70, oy: -8, r: 40 },
      { ox: 105, oy: 5, r: 32 },
      { ox: -30, oy: 8, r: 28 },
      { ox: 40, oy: 15, r: 38 },
    ];
    puffs.forEach((p) => {
      ctx.beginPath();
      ctx.arc(cx + p.ox * scale, cy + p.oy * scale, p.r * scale, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };

  drawCloud(180, 170, 1.4, 0.75);
  drawCloud(340, 230, 0.9, 0.6);
  drawCloud(560, 150, 1.2, 0.7);
  drawCloud(70, 290, 0.7, 0.5);

  // 4. DISTANT ROLLING BLUE-GREEN HILLS
  ctx.fillStyle = "#648a74";
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.bezierCurveTo(200, 480, 380, 500, 600, 470);
  ctx.bezierCurveTo(750, 450, 900, 480, 1024, 460);
  ctx.lineTo(1024, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  // Atmospheric haze over distant hills
  const hazeGrad = ctx.createLinearGradient(0, 450, 0, 540);
  hazeGrad.addColorStop(0, "rgba(186, 230, 253, 0.45)");
  hazeGrad.addColorStop(1, "rgba(186, 230, 253, 0.1)");
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, 450, 1024, 90);

  // 5. MIDGROUND DENSE FOREST TREES & FOLIAGE
  ctx.fillStyle = "#1e4d2b";
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= 1024; x += 30) {
    const treeH = 50 + Math.sin(x * 0.05) * 20 + Math.cos(x * 0.02) * 15;
    ctx.lineTo(x, 560 - treeH);
  }
  ctx.lineTo(1024, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  // 6. FOREGROUND MANICURED GARDEN LAWN
  const lawnGrad = ctx.createLinearGradient(0, 580, 0, 1024);
  lawnGrad.addColorStop(0.0, "#22c55e"); // Bright sunlit grass
  lawnGrad.addColorStop(0.3, "#16a34a"); // Vibrant rich green
  lawnGrad.addColorStop(0.7, "#15803d"); // Forest lawn green
  lawnGrad.addColorStop(1.0, "#166534"); // Deep ground green
  ctx.fillStyle = lawnGrad;
  ctx.fillRect(0, 580, 1024, 444);

  // 7. LUSH FOREGROUND GARDEN SHRUBS & TREES (Framing the view)
  const drawTree = (baseX: number, baseY: number, width: number, height: number, darkColor: string, lightColor: string) => {
    const grad = ctx.createRadialGradient(baseX, baseY - height * 0.6, 10, baseX, baseY - height * 0.6, width * 0.7);
    grad.addColorStop(0, lightColor);
    grad.addColorStop(0.7, darkColor);
    grad.addColorStop(1, "rgba(20, 83, 45, 0.95)");
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.ellipse(baseX, baseY - height * 0.6, width * 0.55, height * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dappled sun highlights on foliage top
    ctx.fillStyle = "rgba(134, 239, 172, 0.45)";
    ctx.beginPath();
    ctx.ellipse(baseX - width * 0.15, baseY - height * 0.85, width * 0.35, height * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Left garden trees
  drawTree(120, 720, 180, 240, "#15803d", "#4ade80");
  drawTree(240, 750, 160, 200, "#166534", "#22c55e");
  drawTree(40, 800, 220, 280, "#14532d", "#16a34a");

  // Right garden trees & flowering shrubs
  drawTree(880, 710, 200, 260, "#15803d", "#4ade80");
  drawTree(760, 760, 170, 210, "#166534", "#22c55e");
  drawTree(960, 790, 240, 300, "#14532d", "#16a34a");

  // Center flowering hedge shrubs
  const flowerColors = ["#f43f5e", "#fbbf24", "#e879f9", "#ffffff", "#38bdf8"];
  for (let f = 0; f < 90; f++) {
    const fx = (f * 37) % 1024;
    const fy = 650 + (f * 19) % 320;
    ctx.fillStyle = flowerColors[f % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 3 + (f % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft warm sunlight glow over the garden
  const gardenLight = ctx.createLinearGradient(0, 580, 0, 1024);
  gardenLight.addColorStop(0, "rgba(254, 240, 138, 0.18)");
  gardenLight.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gardenLight;
  ctx.fillRect(0, 580, 1024, 444);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  textureCache.set(cacheKey, texture);
  return texture;
}
