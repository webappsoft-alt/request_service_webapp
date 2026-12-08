import { describe, expect, it } from "vitest";
import { mapSurfacePixelColor } from "../custom-surface-model";

const hue = ([r, g, b]: number[]) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h =
    max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
};

describe("mapSurfacePixelColor", () => {
  // Levels measured on a dark navy panelled-wall image: low 20, span 47.
  const navy = [
    [28, 40, 72],
    [14, 20, 38],
    [52, 66, 104],
  ];

  it("keeps navy navy (no blow-out to azure)", () => {
    for (const px of navy) {
      const out = mapSurfacePixelColor(px[0], px[1], px[2], 20, 47, 0.14);
      out.forEach((c, i) => expect(Math.abs(c - px[i])).toBeLessThanOrEqual(px[i] * 0.13 + 1));
      expect(Math.abs(hue(out) - hue(px))).toBeLessThan(3);
      expect(out[2]).toBeLessThan(120);
    }
  });

  it("preserves hue for saturated colours and never clips a channel", () => {
    const samples = [
      [200, 40, 40],
      [30, 120, 60],
      [240, 220, 120],
      [250, 250, 250],
      [10, 10, 10],
    ];
    for (const px of samples) {
      const out = mapSurfacePixelColor(px[0], px[1], px[2], 5, 240, 0.14);
      out.forEach((c) => {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(255);
      });
      if (Math.max(...px) - Math.min(...px) > 20) {
        expect(Math.abs(hue(out) - hue(px))).toBeLessThan(3);
      }
    }
  });
});
