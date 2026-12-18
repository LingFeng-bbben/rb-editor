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
  /** BPM 事件（第一项是节奏原点；后续事件会重置本段量化 / 小节起点） */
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

  let barBase = 1;

  for (let i = 0; i < events.length; i++) {
    const segStart = i === 0 ? origin : events[i].time;
    const segEnd = i + 1 < events.length ? events[i + 1].time : Number.POSITIVE_INFINITY;
    const beatMs = 60000 / (events[i].bpm > 0 ? events[i].bpm : 120);
    const segBeats =
      segEnd === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : (segEnd - segStart) / beatMs;

    if (segStart < to && segEnd > from) {
      // 每个 BPM 段都从自己的起点重新按 0 拍划线；BPM 变化点也一定是小节线。
      for (let k = 0; ; k += step) {
        const t = segStart + k * beatMs;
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
        if (isBar) {
          bars.push({ y, num: barBase + Math.round(k / 4) });
        }
      }
    }

    if (segEnd === Number.POSITIVE_INFINITY) break;
    // 下一段从新的小节继续编号；即使上一段最后一拍不完整，也按一小节计。
    barBase += Math.ceil(segBeats / 4 - 1e-9);
  }

  return { lines, bars };
}

/** 某个时间点在第几小节（每个 BPM 段从该 BPM 线重新起算拍子，小节号连续） */
export function barAt(events: { time: number; bpm: number }[], time: number): number {
  const evs = (events.length ? [...events] : [{ time: 0, bpm: 175 }]).sort((a, b) => a.time - b.time);
  const origin = evs[0].time;
  let barBase = 1;
  for (let i = 0; i < evs.length; i++) {
    const segStart = i === 0 ? origin : evs[i].time;
    const segEnd = i + 1 < evs.length ? evs[i + 1].time : Number.POSITIVE_INFINITY;
    const beatMs = 60000 / (evs[i].bpm > 0 ? evs[i].bpm : 120);
    if (time <= segStart + 1e-6) return barBase;
    if (time < segEnd) {
      const beats = (time - segStart) / beatMs;
      return barBase + Math.floor(beats / 4 + 1e-9);
    }
    barBase += Math.ceil((segEnd - segStart) / beatMs / 4 - 1e-9);
  }
  return barBase;
}
