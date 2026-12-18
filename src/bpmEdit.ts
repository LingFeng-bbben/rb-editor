import type { BpmEvent, ChartData, Difficulty, MNote } from "./project";

/** 新增或覆盖某个时间点的 BPM（±1ms 视为同一点） */
export function upsertBpm(events: BpmEvent[], time: number, bpm: number): BpmEvent[] {
  const t = Math.round(time);
  const v = Math.round(bpm * 1000) / 1000;
  const rest = events.filter((e) => Math.abs(e.time - t) > 1);
  return [...rest, { time: t, bpm: v }].sort((a, b) => a.time - b.time);
}

/**
 * 删除某个时间点附近的 BPM 事件。
 * 允许删到一条不剩（导出前校验会拦住），也允许删掉 time=0 的初始段。
 */
export function removeBpmAt(events: BpmEvent[], time: number, tol = 1): BpmEvent[] {
  return events.filter((e) => Math.abs(e.time - time) > tol);
}

/**
 * 拖动 BPM 线：改第 index 条事件的时间，但不越过相邻事件（至少留 1ms 间隔），
 * 也不允许为负。时间取整到毫秒。
 */
export function setBpmTimeAt(events: BpmEvent[], index: number, time: number): BpmEvent[] {
  if (index < 0 || index >= events.length) return events;
  const sorted = events.map((e, i) => ({ e, i })).sort((a, b) => a.e.time - b.e.time);
  const pos = sorted.findIndex((x) => x.i === index);
  if (pos < 0) return events;
  const prev = pos > 0 ? sorted[pos - 1].e.time : undefined;
  const next = pos + 1 < sorted.length ? sorted[pos + 1].e.time : undefined;
  const lo = prev !== undefined ? prev + 1 : 0;
  const hi = next !== undefined ? next - 1 : Number.MAX_SAFE_INTEGER;
  if (lo > hi) return events;
  const t = Math.max(lo, Math.min(hi, Math.round(time)));
  return events.map((e, i) => (i === index ? { ...e, time: t } : e));
}

/**
 * 拖动 BPM 线时，同一 BPM 段内的 note 跟着平移同样的时间差。
 * 段的范围是 [当前 BPM 时间, 下一条 BPM 时间)；保持 note 与 BPM 起点的相对位置，
 * 也就保持了它们原本在量化线上的位置。slide 路径 / slideTo 一起平移。
 */
export function moveBpmWithNotes(
  notes: MNote[],
  events: BpmEvent[],
  index: number,
  time: number,
): { bpmEvents: BpmEvent[]; notes: MNote[] } {
  const bpmEvents = setBpmTimeAt(events, index, time);
  const old = events[index];
  const next = bpmEvents[index];
  if (!old || !next) return { bpmEvents, notes };
  const delta = next.time - old.time;
  if (delta === 0) return { bpmEvents, notes };
  const sorted = events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.time - b.e.time);
  const pos = sorted.findIndex((x) => x.i === index);
  const nextTime = pos >= 0 && pos + 1 < sorted.length ? sorted[pos + 1].e.time : Number.POSITIVE_INFINITY;
  const shifted = notes.map((n) => {
    if (n.time < old.time || n.time >= nextTime) return n;
    const moved: MNote = { ...n, time: n.time + delta };
    if (n.slidePath) moved.slidePath = n.slidePath.map((p) => ({ ...p, time: p.time + delta }));
    if (n.slideTo) moved.slideTo = { ...n.slideTo, time: n.slideTo.time + delta };
    return moved;
  });
  return { bpmEvents, notes: shifted };
}

/**
 * 把谱面头里的 BPM + 事件表转成编辑器的 BPM 事件。
 * 如果第一条事件和 header 的 BPM 相同、且时间 > 0，就把它当作网格原点保留下来
 * （拖动第一根 BPM 线对齐音频后，导出再导入不会丢）。
 */
export function bpmEventsFromChart(header: number, bpms: BpmEvent[]): BpmEvent[] {
  const list = bpms
    .filter((b) => b.time > 0 && b.bpm > 0)
    .sort((a, b) => a.time - b.time);
  const h = header > 0 ? header : 150;
  if (list.length && list[0].time > 0 && list[0].bpm === h) return list;
  return [{ time: 0, bpm: h }, ...list];
}

/** 从各难度谱面的 BPM 事件推导 info 的 BpmMin / BpmMax（没有音符的难度不算） */
export function bpmRangeFromCharts(
  charts: Partial<Record<Difficulty, ChartData>>,
): { min: number; max: number } {
  const all = (["Basic", "Medium", "Hard"] as Difficulty[])
    .map((d) => charts[d])
    .filter((c): c is ChartData => !!c);
  const withNotes = all.filter((c) => c.notes.length > 0);
  const use = withNotes.length ? withNotes : all;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const c of use) {
    for (const e of c.bpmEvents) {
      if (!(e.bpm > 0)) continue;
      min = Math.min(min, e.bpm);
      max = Math.max(max, e.bpm);
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 150, max: 150 };
  return { min, max };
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
