import { BEAT_MS, NOW, type Side } from "./geometry";

export type NoteKind = "note" | "long" | "slide";

export interface MNote {
  id: string;
  side: Side;
  lane: number;
  top?: boolean;
  time: number;
  kind: NoteKind;
  longTime?: number;
  /** 反射目标（Just Reflec 的黄圈贴图） */
  target?: boolean;
  /** 同时押标记（金环，闪烁） */
  sim?: boolean;
  /** 随机轨道（0xFFFF，半透明闪烁） */
  random?: boolean;
  vo?: boolean;
  /** 飞行时间（spawn → hit），新音符用工具设置，导出时写进 RBFF */
  fly?: number;
  /** VO 入场方向 0–6（导出时写进 position） */
  voDir?: number;
  /** flags 的 0x01 位：客户端用普通圆贴图、不走箭头 */
  plain?: boolean;
  slideTo?: { lane: number; time: number };
  /** 从谱面读出来的 slide 路径（含起点），按时间排序 */
  slidePath?: { lane: number; time: number }[];
}

const at = (beat: number) => NOW + beat * BEAT_MS;

export const NOTES: MNote[] = [
  // ── 红 1P ──────────────────────────────────────────────
  { id: "r1", side: "red", lane: 3, time: at(1), kind: "note" },
  { id: "r2", side: "red", lane: 1, time: at(1.75), kind: "note" },
  { id: "r3", side: "red", lane: 2, target: true, time: at(2), kind: "note" },
  { id: "r4", side: "red", lane: 5, time: at(3), kind: "long", longTime: 1.25 * BEAT_MS },
  { id: "r5", side: "red", lane: 0, time: at(4), kind: "note", sim: true },
  { id: "r5b", side: "red", lane: 3, time: at(4), kind: "note", sim: true },
  { id: "r6", side: "red", lane: 4, time: at(5.5), kind: "note" },
  { id: "r7", side: "red", lane: 6, time: at(6.5), kind: "note", target: true },
  { id: "r8", side: "red", lane: 2, top: true, time: at(7.25), kind: "note" },
  { id: "r9", side: "red", lane: 2, time: at(8), kind: "note", random: true },
  { id: "r10", side: "red", lane: 6, time: at(2.5), kind: "note", vo: true },
  // 红色 chain：4 连（lane 1）
  { id: "r11", side: "red", lane: 1, time: at(5.5), kind: "note" },
  { id: "r12", side: "red", lane: 1, time: at(6.5), kind: "note" },
  { id: "r13", side: "red", lane: 1, time: at(7.5), kind: "note" },
  { id: "r14", side: "red", lane: 1, time: at(8.5), kind: "note" },
  // 红色 chain：2 连（lane 4）
  { id: "r15", side: "red", lane: 2, time: at(4), kind: "note" },
  { id: "r16", side: "red", lane: 2, time: at(5), kind: "note" },
  // 红色 TOP chain：2 连（上排 lane 1）
  { id: "r17", side: "red", lane: 1, top: true, time: at(3), kind: "note" },
  { id: "r18", side: "red", lane: 1, top: true, time: at(4), kind: "note" },

  // ── 蓝 2P ──────────────────────────────────────────────
  { id: "b1", side: "blue", lane: 2, time: at(1), kind: "note" },
  { id: "b2", side: "blue", lane: 4, time: at(2), kind: "note" },
  { id: "b3", side: "blue", lane: 0, time: at(4), kind: "note" },
  { id: "b5", side: "blue", lane: 6, time: at(4.5), kind: "slide", slideTo: { lane: 0, time: at(6) } },
  { id: "b4", side: "blue", lane: 3, target: true, time: at(6), kind: "note" },
  { id: "b6", side: "blue", lane: 5, time: at(7), kind: "note" },
  { id: "b7", side: "blue", lane: 5, time: at(8), kind: "note" },
  { id: "b8", side: "blue", lane: 5, time: at(9), kind: "note" },
  { id: "b9", side: "blue", lane: 3, time: at(8.25), kind: "note", random: true },
  { id: "b10", side: "blue", lane: 4, time: at(3.25), kind: "note", vo: true },
  { id: "b11", side: "blue", lane: 1, top: true, time: at(5), kind: "note" },
  { id: "b12", side: "blue", lane: 0, top: true, time: at(2.5), kind: "long", longTime: 1.25 * BEAT_MS },
  // 蓝色 chain：5 连（lane 2）
  { id: "b13", side: "blue", lane: 2, time: at(2.5), kind: "note" },
  { id: "b14", side: "blue", lane: 2, time: at(3.5), kind: "note" },
  { id: "b15", side: "blue", lane: 2, time: at(4.5), kind: "note" },
  { id: "b16", side: "blue", lane: 2, time: at(5.5), kind: "note" },
  { id: "b17", side: "blue", lane: 2, time: at(6.5), kind: "note" },
];

/** 反射配对：from 的 reflectNote[] 指向 to，目标总在另一侧 */
export const LINKS: { from: string; to: string }[] = [
  { from: "b2", to: "r3" },
  { from: "r6", to: "b4" },
  { from: "b4", to: "r7" },
];

/** chain 分组（同轨连续，演示用） */
export const CHAINS: string[][] = [
  ["b6", "b7", "b8"],
  ["r11", "r12", "r13", "r14"],
  ["r15", "r16"],
  ["r17", "r18"],
  ["b13", "b14", "b15", "b16", "b17"],
];

export const BPM_EVENTS = [
  { time: 0, bpm: 175 },
  { time: at(8.5), bpm: 160 },
];

export const byId = (id: string) => NOTES.find((n) => n.id === id)!;
