import type { Side } from "./geometry";
import type { RbInfo } from "./rb/package";

export type Difficulty = "Basic" | "Medium" | "Hard";

export type NoteKind = "note" | "long" | "slide";

/** 导入时保留、导出时要回写的原始字段（编辑器不直接编辑它们） */
export interface NoteRaw {
  /** 同侧同时押的计数（RBFF 的 sameTimeReflects） */
  sameTimeReflects?: number;
  /** 编辑器不管理的 flags 位（0x02 / 0x40 / 0x80） */
  extraFlags?: number;
}

export interface MNote {
  id: string;
  side: Side;
  lane: number;
  top?: boolean;
  /** 到达判定线的时间（ms） */
  time: number;
  kind: NoteKind;
  longTime?: number;
  /** 同时押标记（金环，闪烁） */
  sim?: boolean;
  /** 随机轨道（0xFFFF，半透明闪烁） */
  random?: boolean;
  /** 斜向入场（voFlag = 2） */
  vo?: boolean;
  /** 飞行时间（spawn → hit），导出时写进 RBFF */
  fly?: number;
  /** 设置下落时间时用的分音（分母），只用于显示/还原分数，导出不写 */
  flyDen?: number;
  /** flags 的 0x01 位：客户端用普通圆贴图、不走箭头 */
  plain?: boolean;
  slideTo?: { lane: number; time: number };
  /** slide 路径（含起点），按时间递增 */
  slidePath?: { lane: number; time: number }[];
  raw?: NoteRaw;
}

export interface BpmEvent {
  time: number;
  bpm: number;
}

export interface Link {
  from: string;
  to: string;
}

/** 单个难度的全部可编辑数据 */
export interface ChartData {
  notes: MNote[];
  chains: string[][];
  bpmEvents: BpmEvent[];
  links: Link[];
  /** 导入时的 RBFF 版本，导出时沿用 */
  version: number;
  /** 这首歌的 flyTime 默认值（新音符用） */
  flyTime: number;
}

export interface ProjectMeta {
  info: Partial<RbInfo>;
  /** 封面原始字节（导出时再裁成 artwork / artwork2x） */
  cover: Uint8Array | null;
  /** 封面的 object URL，用于界面预览 */
  coverUrl: string | null;
}

export const DIFFS: Difficulty[] = ["Basic", "Medium", "Hard"];

export function emptyChart(bpm = 150): ChartData {
  return {
    notes: [],
    chains: [],
    bpmEvents: [{ time: 0, bpm }],
    links: [],
    version: 13,
    flyTime: 2400,
  };
}

export function cloneChart(c: ChartData): ChartData {
  // notes 的元素是不可变的，浅拷贝数组即可
  return {
    notes: [...c.notes],
    chains: c.chains.map((g) => [...g]),
    bpmEvents: c.bpmEvents.map((b) => ({ ...b })),
    links: c.links.map((l) => ({ ...l })),
    version: c.version,
    flyTime: c.flyTime,
  };
}

/** 把一组音符里最常见的 flyTime 当作默认值 */
export function commonFly(notes: { fly?: number }[], fallback = 2400): number {
  const counts = new Map<number, number>();
  for (const n of notes) {
    if (!n.fly) continue;
    counts.set(n.fly, (counts.get(n.fly) ?? 0) + 1);
  }
  let best = fallback;
  let bestCount = 0;
  for (const [fly, count] of counts) {
    if (count > bestCount) {
      best = fly;
      bestCount = count;
    }
  }
  return best;
}
