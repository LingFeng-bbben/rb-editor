import type { BpmEvent } from "./project";

/** 新增或覆盖某个时间点的 BPM（±1ms 视为同一点） */
export function upsertBpm(events: BpmEvent[], time: number, bpm: number): BpmEvent[] {
  const t = Math.round(time);
  const v = Math.round(bpm * 1000) / 1000;
  const rest = events.filter((e) => Math.abs(e.time - t) > 1);
  return [...rest, { time: t, bpm: v }].sort((a, b) => a.time - b.time);
}

/** 删除某个时间点附近的 BPM 事件（保留第一段：time=0） */
export function removeBpmAt(events: BpmEvent[], time: number, tol = 1): BpmEvent[] {
  const keep = events.filter((e) => !(Math.abs(e.time - time) <= tol && e.time > 0));
  return keep.length ? keep : events;
}

/** 找出离某个时间最近的 BPM 事件（用于点击编辑） */
export function nearestBpm(events: BpmEvent[], time: number, tol: number): BpmEvent | null {
  let best: BpmEvent | null = null;
  let bestD = tol;
  for (const e of events) {
    const d = Math.abs(e.time - time);
    if (d <= bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}
