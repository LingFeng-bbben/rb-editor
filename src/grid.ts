/** 网格生成：纯函数，方便单测 */
import { PX_PER_BEAT } from "./geometry";

export interface GridLine {
  y: number;
  kind: "bar" | "beat" | "sub";
  key: string;
}

export interface GridBar {
  y: number;
  num: number;
}

export interface GridOptions {
  /** BPM 事件（第一项是节奏原点） */
  events: { time: number; bpm: number }[];
  /** 当前量化（1/N 小节 → step = 4/quant 拍） */
  quant: number;
  /** 缩放比例，1 = 100%（100% 时 76px/拍） */
  zoom: number;
  /** 可见时间窗（毫秒） */
  from: number;
  to: number;
  /** time = 0 对应的 y */
  judgeY: number;
  /** 当前缩放下的 毫秒→像素 */
  pxPerMs: number;
  /** 曲子结束时间，用来兜住最后一段 */
  endTime: number;
}

export function buildGrid(o: GridOptions): { lines: GridLine[]; bars: GridBar[] } {
  const lines: GridLine[] = [];
  const bars: GridBar[] = [];
  const events = (o.events.length ? [...o.events] : [{ time: 0, bpm: 175 }]).sort(
    (a, b) => a.time - b.time,
  );

  const stepBeats = 4 / o.quant;
  const pxStep = stepBeats * PX_PER_BEAT * o.zoom;
  const stride = Math.max(1, Math.ceil(5 / Math.max(pxStep, 0.001)));
  const step = stepBeats * stride;

  const origin = events[0].time;
  const end = Math.max(o.endTime, 1000);
  const from = Math.max(origin - 1, o.from);
  const to = Math.min(end, o.to);
  if (to <= from) return { lines, bars };

  let beatAt = 0; // 段起点对应的全局拍号
  let lastBar = -1e9;

  for (let i = 0; i < events.length; i++) {
    const segStart = i === 0 ? origin : events[i].time;
    const segEnd = i + 1 < events.length ? events[i + 1].time : Number.POSITIVE_INFINITY;
    const beatMs = 60000 / (events[i].bpm > 0 ? events[i].bpm : 120);

    if (segStart < to && segEnd > from) {
      // 全局拍号对齐：k 取 step 的整数倍，只在本段范围内出现
      const k0 = Math.max(beatAt, Math.ceil((beatAt - 1e-9) / step) * step);
      for (let k = k0; ; k += step) {
        const t = segStart + (k - beatAt) * beatMs;
        if (t >= segEnd || t > to) break; // 段尾交给下一段，避免变速点出现两条线
        if (t < from) continue;
        const y = o.judgeY - t * o.pxPerMs;
        const isBar = Math.abs(k / 4 - Math.round(k / 4)) < 1e-6;
        const isBeat = Math.abs(k - Math.round(k)) < 1e-6;
        lines.push({
          y,
          kind: isBar ? "bar" : isBeat ? "beat" : "sub",
          key: `s${i}-${Math.round(k * 1000)}`,
        });
        if (isBar && k / 4 > lastBar + 0.5) {
          lastBar = k / 4;
          bars.push({ y, num: Math.round(k / 4) + 1 });
        }
      }
    }

    if (segEnd === Number.POSITIVE_INFINITY) break;
    beatAt += (segEnd - segStart) / beatMs;
  }

  return { lines, bars };
}

/** 某个时间点在第几小节（从第一个 BPM 事件起算，4 拍一小节） */
export function barAt(events: { time: number; bpm: number }[], time: number): number {
  const evs = (events.length ? [...events] : [{ time: 0, bpm: 175 }]).sort((a, b) => a.time - b.time);
  const origin = evs[0].time;
  let beats = 0;
  for (let i = 0; i < evs.length; i++) {
    const segStart = i === 0 ? origin : evs[i].time;
    const segEnd = i + 1 < evs.length ? evs[i + 1].time : Number.POSITIVE_INFINITY;
    const beatMs = 60000 / (evs[i].bpm > 0 ? evs[i].bpm : 120);
    if (time <= segStart) break;
    const end = Math.min(time, segEnd);
    beats += (end - segStart) / beatMs;
    if (time <= segEnd) break;
  }
  return Math.floor(beats / 4) + 1;
}
