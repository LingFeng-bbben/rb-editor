import type { MNote } from "./project";
import type { LaneLayout } from "./geometry";
import { noteCenterX } from "./chainSelect";

export interface BoxRect {
  /** 场内的 x 坐标（不是 clientX） */
  x1: number;
  x2: number;
  fromTime: number;
  toTime: number;
}

/** 框选音符：所有侧、主轨/上排都算，只要中心落在矩形内 */
export function notesInRect(
  notes: MNote[],
  rect: BoxRect,
  layout: LaneLayout = "classic",
): MNote[] {
  const xlo = Math.min(rect.x1, rect.x2);
  const xhi = Math.max(rect.x1, rect.x2);
  const tA = Math.min(rect.fromTime, rect.toTime);
  const tB = Math.max(rect.fromTime, rect.toTime);
  return notes
    .filter((n) => {
      const x = noteCenterX(n, layout);
      return x >= xlo && x <= xhi;
    })
    .filter((n) => n.time >= tA && n.time <= tB)
    .sort((a, z) => a.time - z.time || a.side.localeCompare(z.side) || a.lane - z.lane);
}
