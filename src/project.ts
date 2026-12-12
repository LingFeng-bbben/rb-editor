import type { MNote } from "./mock";
import type { RbInfo } from "./rb/package";

export type Difficulty = "Basic" | "Medium" | "Hard";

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
  /** 这首歌的 flyTime 默认值（导入时取第一个音符） */
  flyTime: number;
}

export interface ProjectMeta {
  info: Partial<RbInfo>;
  /** 封面原始字节（导出的 artwork） */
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
    version: 14,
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
