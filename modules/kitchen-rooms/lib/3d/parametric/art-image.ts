/**
 * Puts the generated picture on a placed painting, so the 3D wall art shows
 * the same image the user picked in chat instead of a procedural pattern.
 *
 * The image is a product shot of the framed piece on a plain background.
 * We crop to the artwork inside the frame (the 3D model draws its own
 * frame), shrink it to a small JPEG so the project stays light, and size the
 * piece to the artwork's proportions so nothing is stretched or cut off.
 */
import { KIND_DIMENSIONS, type ParametricObjectSpec } from "./spec";

export interface ArtBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bounding box of the framed piece in RGBA pixels: everything that differs
 * from the background colour found in the four corners. Null when there is
 * no clear plain background (e.g. a room scene), so the whole image is used.
 */
export function artBounds(px: Uint8ClampedArray | number[], w: number, h: number): ArtBounds | null {
  if (w < 8 || h < 8) return null;
  const at = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return [px[i], px[i + 1], px[i + 2]];
  };
  const patch = Math.max(2, Math.round(Math.min(w, h) * 0.02));
  const corners = [
    [0, 0],
    [w - patch, 0],
    [0, h - patch],
    [w - patch, h - patch],
  ].map(([cx, cy]) => {
    const sum = [0, 0, 0];
    for (let y = cy; y < cy + patch; y++)
      for (let x = cx; x < cx + patch; x++) {
        const c = at(x, y);
        sum[0] += c[0];
        sum[1] += c[1];
        sum[2] += c[2];
      }
    return sum.map((v) => v / (patch * patch));
  });
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const bg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4);
  // Corners must agree on one background colour.
  if (corners.some((c) => dist(c, bg) > 30)) return null;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (dist(at(x, y), bg) > 42) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const box = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  const share = (box.w * box.h) / (w * h);
  // Nearly the whole image (no margin) or a speck: use the full picture.
  if (share > 0.96 || share < 0.12) return null;
  return box;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read the generated image"));
    img.src = src;
  });
}

const MAX_SIDE = 768;

/** Crop the artwork out of the generated image; returns a JPEG data URL. */
export async function cropArtImage(
  source: string | Blob,
  frameFraction: number,
): Promise<{ url: string; aspect: number }> {
  const objectUrl = typeof source === "string" ? null : URL.createObjectURL(source);
  try {
    const img = await loadImage(objectUrl ?? (source as string));
    const scan = document.createElement("canvas");
    const s = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
    scan.width = Math.max(1, Math.round(img.naturalWidth * s));
    scan.height = Math.max(1, Math.round(img.naturalHeight * s));
    const sctx = scan.getContext("2d", { willReadFrequently: true });
    if (!sctx) throw new Error("Canvas unavailable");
    sctx.drawImage(img, 0, 0, scan.width, scan.height);

    let crop: ArtBounds = { x: 0, y: 0, w: scan.width, h: scan.height };
    const found = artBounds(sctx.getImageData(0, 0, scan.width, scan.height).data, scan.width, scan.height);
    if (found) {
      // Step inside the painted frame so the 3D frame is not doubled.
      const inset = Math.round(Math.min(found.w, found.h) * Math.min(0.2, Math.max(0, frameFraction) + 0.015));
      crop = {
        x: found.x + inset,
        y: found.y + inset,
        w: Math.max(8, found.w - inset * 2),
        h: Math.max(8, found.h - inset * 2),
      };
    }

    const out = document.createElement("canvas");
    const o = Math.min(1, MAX_SIDE / Math.max(crop.w, crop.h));
    out.width = Math.max(1, Math.round(crop.w * o));
    out.height = Math.max(1, Math.round(crop.h * o));
    const octx = out.getContext("2d");
    if (!octx) throw new Error("Canvas unavailable");
    octx.imageSmoothingQuality = "high";
    octx.drawImage(scan, crop.x, crop.y, crop.w, crop.h, 0, 0, out.width, out.height);
    return { url: out.toDataURL("image/jpeg", 0.86), aspect: crop.h / crop.w };
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/** Painting size with the artwork's proportions, inside the wall-art limits. */
export function sizeForArt(spec: ParametricObjectSpec, aspect: number): { width: number; height: number } {
  const [minW, , maxW] = KIND_DIMENSIONS.wall_art.width;
  const [minH, , maxH] = KIND_DIMENSIONS.wall_art.height;
  const fw = Math.min(spec.frameWidth, Math.min(spec.width, spec.height) * 0.2);
  // Keep the planned width; the canvas (inside the frame) takes the image's aspect.
  let width = spec.width;
  let height = (width - fw * 2) * aspect + fw * 2;
  if (height > maxH) {
    height = maxH;
    width = (height - fw * 2) / aspect + fw * 2;
  }
  if (height < minH) {
    height = minH;
    width = (height - fw * 2) / aspect + fw * 2;
  }
  width = Math.min(maxW, Math.max(minW, width));
  return { width: Math.round(width * 10) / 10, height: Math.round(height * 10) / 10 };
}

/**
 * The spec to place for a generated item: wall art gets its picture.
 * Any failure keeps the spec as it was (the piece is still placed).
 */
export async function withArtImage(
  spec: ParametricObjectSpec,
  source: string | Blob | null | undefined,
): Promise<ParametricObjectSpec> {
  if (spec.kind !== "wall_art" || !source || typeof document === "undefined") return spec;
  try {
    const frameFraction = spec.width > 0 ? spec.frameWidth / spec.width : 0;
    const art = await cropArtImage(source, frameFraction);
    return { ...spec, ...sizeForArt(spec, art.aspect), artImageUrl: art.url };
  } catch {
    return spec;
  }
}
