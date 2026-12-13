import type { MNote } from "./project";

export interface TimeRange {
  from: number;
  to: number;
}

/** 音符占据的时间区间终点：长按看 longTime，slide 看路径末端 */
export function noteEnd(n: MNote): number {
  if (n.kind === "long") return n.time + (n.longTime ?? 0);
  if (n.kind === "slide") {
    const path = n.slidePath;
    if (path && path.length) return Math.max(n.time, path[path.length - 1].time);
    if (n.slideTo) return Math.max(n.time, n.slideTo.time);
  }
  return n.time;
}

/**
 * 音符是否落在（或跨过）可见时间窗里。
 * 长按/多段 slide 要按整段判断，否则头在窗口外就会被裁掉。
 */
export function noteVisible(n: MNote, range: TimeRange): boolean {
  return noteEnd(n) >= range.from && n.time <= range.to;
}
