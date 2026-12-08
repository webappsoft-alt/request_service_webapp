import type { MaterialPalette } from "@/modules/kitchen-rooms/types/design";

const nice = (v: string | undefined) => (v ? v.replace(/_/g, " ") : "");

/**
 * One-line summary of a project's current finishes, sent with image
 * generation so "match our current theme" uses the real room colours.
 * Returns undefined when the project has no palette.
 */
export function projectThemeSummary(m: MaterialPalette | undefined | null, style?: string | null): string | undefined {
  if (!m) return undefined;
  const parts: string[] = [];
  if (style) parts.push(`style ${nice(style)}`);
  const w = m.wallPaint;
  if (w) {
    const perWall = w.walls
      ? Object.entries(w.walls)
          .filter(([, v]) => v && (v.design || v.color))
          .map(([k, v]) => `${k} ${nice(v!.design) || "paint"} ${v!.color ?? ""}`.trim())
      : [];
    parts.push(`walls: ${nice(w.design) || "paint"} ${w.name} ${w.color}${perWall.length ? ` (${perWall.join(", ")})` : ""}`);
  }
  if (m.cabinetFinish) parts.push(`cabinets: ${m.cabinetFinish.name} ${m.cabinetFinish.color} (${nice(m.cabinetFinish.type)})`);
  if (m.countertop) parts.push(`countertop: ${m.countertop.name} ${nice(m.countertop.material)} ${m.countertop.color}`);
  if (m.backsplash) parts.push(`backsplash: ${m.backsplash.name} ${nice(m.backsplash.material)} ${m.backsplash.color}`);
  if (m.flooring) parts.push(`floor: ${m.flooring.name} ${nice(m.flooring.material)} ${m.flooring.color}`);
  if (m.ceiling) parts.push(`ceiling: ${nice(m.ceiling.design)}${m.ceiling.color ? ` ${m.ceiling.color}` : ""}`);
  if (m.doorsWindows) {
    parts.push(
      `doors ${m.doorsWindows.doorColor}, windows ${m.doorsWindows.windowColor}${m.doorsWindows.trimColor ? `, trim ${m.doorsWindows.trimColor}` : ""}`,
    );
  }
  const text = parts.join("; ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 800) : undefined;
}
