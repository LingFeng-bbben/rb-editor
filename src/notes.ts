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

export interface HitEvent {
  time: number;
  side: MNote["side"];
}

/** 判定线打击音事件：每颗音符一次，slide 的每个节点（含末端）各一次，按时间排序 */
export function hitEvents(notes: MNote[]): HitEvent[] {
  const out: HitEvent[] = [];
  for (const n of notes) {
    out.push({ time: n.time, side: n.side });
    if (n.slidePath) {
      for (let k = 1; k < n.slidePath.length; k++) {
        out.push({ time: n.slidePath[k].time, side: n.side });
      }
    }
  }
  return out.sort((a, b) => a.time - b.time);
}
