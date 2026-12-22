import type { MNote } from "./project";
import { bpmAt, type BpmPoint } from "./snap";

/**
 * 放置参数：下落时间（分数形式 n/d）/ 入场（voFlag）/ 随机轨道。
 * n/d 表示「n 个 1/d 音符」：5/4 = 5 个四分音符 = 5 拍，5/8 = 5 个八分音符 = 2.5 拍。
 */
export interface Placement {
  /** 分子：当前分音下的音符个数 */
  num: number;
  /** 分母 / 分音：4 = 四分音符、8 = 八分音符、16 = 十六分音符……（下拉选项见 SPEED_DENS） */
  den: number;
  /** true = 普通入场（voFlag 2，圆贴图）；false = 直着下落（voFlag 0，心形贴图） */
  vo: boolean;
  /** 随机轨道（position = 0xFFFF） */
  random: boolean;
}

export const DEFAULT_NUM = 5;
export const DEFAULT_DEN = 4;
export const MIN_NUM = 1;
export const MAX_NUM = 999;
export const MIN_DEN = 1;
export const MAX_DEN = 64;
/** 分音下拉框的可选分母 */
export const SPEED_DENS = [3, 4, 6, 8, 16];
/** 显示/换算时优先尝试的分音（4、8、16、32、64） */
const DEN_CANDIDATES = [4, 8, 16, 32, 64];

/** 一拍的毫秒数（BPM 非法时按 150） */
export function msPerBeat(bpm: number): number {
  return 60000 / (bpm > 0 ? bpm : 150);
}

/** 拍数 → 下落时间（毫秒，至少 1ms） */
export function beatsToMs(beats: number, bpm: number): number {
  return Math.max(1, Math.round(beats * msPerBeat(bpm)));
}

/** 毫秒 → 拍数 */
export function msToBeats(ms: number, bpm: number): number {
  return ms / msPerBeat(bpm);
}

/** n 个 1/d 音符 = n × 4/d 拍 */
export function fractionToBeats(num: number, den: number): number {
  return den > 0 ? (num * 4) / den : 0;
}

/** 分数形式的下落时间 → 毫秒（BPM 取音符 hit 时刻） */
export function fractionToMs(num: number, den: number, bpm: number): number {
  return beatsToMs(fractionToBeats(num, den), bpm);
}

function round3(v: number) {
  return Math.round(v * 1000) / 1000;
}

/** 拍数 → 分数：优先用给定分母；否则在 4/8/16/32/64 里找能让分子成整数的 */
export function beatsToFraction(beats: number, den?: number): { num: number; den: number } {
  if (den && den > 0) return { num: round3((beats * den) / 4), den };
  for (const d of DEN_CANDIDATES) {
    const raw = (beats * d) / 4;
    if (Math.abs(raw - Math.round(raw)) < 1e-6) return { num: Math.round(raw), den: d };
  }
  // 对不上任何分音网格（比如导入的奇怪毫秒值）：用 4 分音符 + 小数分子
  return { num: round3(beats), den: 4 };
}

export interface NoteSpeed {
  num: number;
  den: number;
  beats: number;
  ms: number;
}

/** 一颗音符的下落时间（拍 / 毫秒 / 分数），BPM 取 hit 时刻；den 是当前分音（不传就自动推断） */
export function speedOfNote(
  n: Pick<MNote, "time" | "fly">,
  events: BpmPoint[],
  fallbackFly = 2400,
  den?: number,
): NoteSpeed {
  const bpm = bpmAt(events, n.time);
  const ms = n.fly ?? fallbackFly;
  const beats = msToBeats(ms, bpm);
  const f = beatsToFraction(beats, den);
  return { ...f, beats, ms };
}

/** 显示用的数字格式：整数直接显示，小数最多两位 */
export function formatNum(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
}

/** 球速标签：只显示当前分音下的分子（如 5），不显示分母 */
export function speedLabel(s: { num: number }): string {
  return formatNum(s.num);
}

/** 「下落速度」工具：每拖动 40px 改 0.5 个绿字数值，上/右为正，下/左为负 */
export const SPEED_DRAG_PX = 40;
export const SPEED_DRAG_STEP = 0.5;

export function speedDragSteps(dx: number, dy: number): number {
  return Math.trunc((dx - dy) / SPEED_DRAG_PX);
}

/** 按拖动位移计算新的绿字分子（不低于 0.5；原本更小时以原值为下限） */
export function speedNumAfterDrag(baseNum: number, dx: number, dy: number): number {
  const steps = speedDragSteps(dx, dy);
  if (steps === 0) return baseNum;
  const min = Math.min(SPEED_DRAG_STEP, baseNum);
  return Math.max(min, round3(baseNum + steps * SPEED_DRAG_STEP));
}

/** 生成另一侧的同位置音符（同时放置 1P / 2P）；id 由调用方提供 */
export function mirrorNote(note: MNote, id: string): MNote {
  return {
    ...note,
    id,
    side: note.side === "red" ? "blue" : "red",
  };
}

/**
 * 直着下落（voFlag = 0）的音符必须是固定轨道：客户端只在普通入场（voFlag = 2）上做随机。
 * 因此 random 为真时强制 voFlag = 2。
 */
export function normalizePlacement(p: Placement): Placement {
  if (!p.random || p.vo) return p;
  return { ...p, vo: true };
}

/** 把工具栏的一次改动应用到放置参数（保持 voFlag 0 与随机互斥） */
export function patchPlacement(p: Placement, patch: Partial<Placement>): Placement {
  const next: Placement = { ...p, ...patch };
  // 只换分音（不换分子）= 换单位：分子按比例换算，实际拍数不变（5/4 → 10/8）
  if (patch.den !== undefined && patch.num === undefined && p.den > 0 && patch.den > 0) {
    next.num = round3((p.num * patch.den) / p.den);
  }
  // 用户明确勾上「直着下落」时，随机必须一起关掉
  if (patch.vo === false) next.random = false;
  // 用户勾上「随机」时，入场自动切成普通入场（voFlag 2）
  if (next.random) next.vo = true;
  return next;
}

/** 上排音符不允许随机轨道；随机也只对普通入场（voFlag 2）生效 */
export function randomEnabled(p: Pick<Placement, "random" | "vo">, top: boolean): boolean {
  return p.random && p.vo && !top;
}

/**
 * 对已选音符应用同一条规则（返回新对象；没有相关字段时原样返回）。
 * 注意：只对用户在工具栏上改的字段生效，不会改写导入数据里没动过的组合。
 */
export function applyPlacementToNote<
  T extends { vo?: boolean; random?: boolean; top?: boolean },
>(note: T, patch: Partial<Placement>): T {
  if (patch.vo === undefined && patch.random === undefined) return note;
  const next = { ...note };
  if (patch.vo !== undefined) next.vo = patch.vo;
  if (patch.random !== undefined) next.random = patch.random;
  if (patch.vo === false) next.random = false;
  // 上排音符永远是固定轨道
  if (next.random && next.top) next.random = false;
  if (next.random) next.vo = true;
  return next as T;
}
