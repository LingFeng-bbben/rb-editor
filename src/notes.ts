import type { MNote } from "./mock";

export interface TimeRange {
  from: number;
  to: number;
}

/**
 * 音符是否落在（或跨过）可见时间窗里。
 * 长按要按整段 [time, time+longTime] 判断，否则特别长的 hold 一旦头在窗口外就会被裁掉。
 */
export function noteVisible(n: MNote, range: TimeRange): boolean {
  const start = n.time;
  const end = n.kind === "long" ? n.time + (n.longTime ?? 0) : n.time;
  return end >= range.from && start <= range.to;
}
