/** 量化吸附：按点击位置所在 BPM 段计算步长 */
export interface BpmPoint {
  time: number;
  bpm: number;
}

/** 取某个时间点生效的 BPM（分段查找，未命中用第一段） */
export function bpmAt(events: BpmPoint[], time: number): number {
  if (!events.length) return 150;
  const sorted = [...events].sort((a, b) => a.time - b.time);
  let bpm = sorted[0].bpm || 150;
  for (const ev of sorted) {
    if (ev.time <= time + 1e-6 && ev.bpm > 0) bpm = ev.bpm;
    else if (ev.time > time + 1e-6) break;
  }
  return bpm;
}

/** 吸附步长（毫秒）：1/quant 小节 = 4/quant 拍 */
export function snapStepMs(events: BpmPoint[], time: number, quant: number): number {
  const bpm = bpmAt(events, time);
  const q = quant > 0 ? quant : 16;
  return (60000 / bpm) * (4 / q);
}

/** 格点原点：第一段 BPM 的起点（和网格生成保持一致） */
export function gridOrigin(events: BpmPoint[]): number {
  if (!events.length) return 0;
  return Math.min(...events.map((e) => e.time));
}

/** 把时间吸附到最近的格点（以第一段 BPM 的起点为原点，和网格对齐） */
export function snapTime(events: BpmPoint[], time: number, quant: number): number {
  const step = snapStepMs(events, time, quant);
  const origin = gridOrigin(events);
  return origin + Math.round((time - origin) / step) * step;
}
