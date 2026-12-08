import { describe, expect, it } from "vitest";
import { artBounds, sizeForArt, withArtImage } from "@/modules/kitchen-rooms/lib/3d/parametric/art-image";
import { sanitizeObjectSpec } from "@/modules/kitchen-rooms/lib/3d/parametric/spec";

/** RGBA image filled with `bg`, with a `fg` rectangle drawn on it. */
function picture(w: number, h: number, bg: number[], rect?: { x: number; y: number; w: number; h: number; fg: number[] }) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inRect = rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
      const c = inRect ? rect!.fg : bg;
      px.set([c[0], c[1], c[2], 255], (y * w + x) * 4);
    }
  return px;
}

const art = (over: Record<string, unknown> = {}) =>
  sanitizeObjectSpec({ kind: "wall_art", name: "Kitchen Painting", width: 36, height: 48, depth: 2, frameWidth: 1.5, ...over });

describe("generated painting image", () => {
  it("finds the framed piece on a plain background", () => {
    const px = picture(200, 200, [240, 238, 235], { x: 50, y: 30, w: 100, h: 140, fg: [40, 60, 120] });
    const b = artBounds(px, 200, 200)!;
    expect(b.x).toBeGreaterThanOrEqual(50);
    expect(b.x).toBeLessThanOrEqual(52);
    expect(b.y).toBeGreaterThanOrEqual(30);
    expect(b.w).toBeGreaterThanOrEqual(97);
    expect(b.w).toBeLessThanOrEqual(100);
    expect(b.h).toBeGreaterThanOrEqual(137);
  });

  it("uses the whole picture when there is no plain background", () => {
    // Artwork fills the frame edge to edge.
    expect(artBounds(picture(100, 100, [20, 90, 160]), 100, 100)).toBeNull();
    // Corners disagree (a room scene): no crop.
    const px = picture(100, 100, [240, 240, 240], { x: 0, y: 0, w: 50, h: 100, fg: [30, 30, 30] });
    expect(artBounds(px, 100, 100)).toBeNull();
  });

  it("sizes the piece to the artwork's proportions within wall-art limits", () => {
    const spec = art();
    const tall = sizeForArt(spec, 1.5);
    expect(tall.width).toBe(36);
    expect(tall.height).toBeCloseTo((36 - 3) * 1.5 + 3, 1);
    const square = sizeForArt(spec, 1);
    expect(square.height).toBe(36);
    // Very tall art is capped at the maximum height and narrowed to match.
    const banner = sizeForArt(spec, 3);
    expect(banner.height).toBe(54);
    expect(banner.width).toBeLessThan(36);
  });

  it("keeps the picture on wall art only, and only safe URLs", () => {
    expect(art({ artImageUrl: "data:image/jpeg;base64,AAAA" }).artImageUrl).toBe("data:image/jpeg;base64,AAAA");
    expect(art({ artImageUrl: "javascript:alert(1)" }).artImageUrl).toBeUndefined();
    expect(
      sanitizeObjectSpec({ kind: "chair", artImageUrl: "data:image/png;base64,AAAA" }).artImageUrl,
    ).toBeUndefined();
  });

  it("leaves other objects and missing images unchanged", async () => {
    const chair = sanitizeObjectSpec({ kind: "chair" });
    expect(await withArtImage(chair, "data:image/png;base64,AAAA")).toBe(chair);
    const painting = art();
    expect(await withArtImage(painting, null)).toBe(painting);
  });
});
