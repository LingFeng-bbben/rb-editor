// 纯几何常量：草稿阶段只用来摆位，之后的时间→像素换算也放这里
export const BPM = 175;
export const BEAT_MS = 60000 / BPM;
export const PX_PER_BEAT = 76;
export const PX_PER_MS = PX_PER_BEAT / BEAT_MS;

/** 草稿里固定一个“当前播放位置”，方便摆样例音符 */
export const NOW = 8000;
/** 判定线距轨道底部的像素 */
export const JUDGE_GAP = 62;
/** 轨道表头高度 */
export const HEADER_H = 48;

export const PAD = 14;
export const RULER_W = 52;
export const MAIN_LANE_W = 48;
export const TOP_LANE_W = 48;
export const TOP_GAP = 0;
export const GUTTER_W = 84;

export const SIDE_W = MAIN_LANE_W * 7 + TOP_GAP + TOP_LANE_W * 3;
export const FIELD_W = PAD * 2 + RULER_W + SIDE_W * 2 + GUTTER_W;

export type Side = "red" | "blue";

export const SIDE_LABEL: Record<Side, string> = { red: "1P · 红", blue: "2P · 蓝" };

/** 单侧左边缘的 x */
export function sideX(side: Side) {
  return side === "red" ? PAD + RULER_W : PAD + RULER_W + SIDE_W + GUTTER_W;
}

/** 主轨道 0–6：6 在最外，0 在最内（贴着中间的地带） */
export function mainLaneX(side: Side, lane: number) {
  const base = side === "red" ? sideX(side) + TOP_LANE_W * 3 + TOP_GAP : sideX(side);
  return base + (6 - lane) * MAIN_LANE_W + MAIN_LANE_W / 2;
}

/** 上排 0–2：2 在最外，0 在最内 */
export function topLaneX(side: Side, idx: number) {
  const base = side === "red" ? sideX(side) : sideX(side) + MAIN_LANE_W * 7 + TOP_GAP;
  return base + (2 - idx) * TOP_LANE_W + TOP_LANE_W / 2;
}

/** 手动缩放：1 = 100%，滚轮/按钮改这里 */
let zoom = 1;

export function setZoom(z: number) {
  zoom = Math.min(4, Math.max(0.25, z));
}

export function getZoom() {
  return zoom;
}

/** 当前缩放下的 毫秒 → 像素 */
export function pxPerMs() {
  return (PX_PER_BEAT * zoom) / BEAT_MS;
}

export function yFor(time: number, judgeY: number, now = NOW) {
  return judgeY - (time - now) * pxPerMs();
}

export function timeFor(y: number, judgeY: number, now = NOW) {
  return now + (judgeY - y) / pxPerMs();
}
