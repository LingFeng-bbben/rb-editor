// 纯几何常量与时间↔像素换算
/** 网格/像素比例的参考 BPM（100% 时 76px/拍按这个 BPM 折算成 px/ms） */
export const BPM = 175;
export const BEAT_MS = 60000 / BPM;
export const PX_PER_BEAT = 76;
export const PX_PER_MS = PX_PER_BEAT / BEAT_MS;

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

/** 轨道显示顺序：classic = 现有布局；split = TOP 0123 TOP 456 TOP */
export type LaneLayout = "classic" | "split";

export interface LaneCell {
  k: "top" | "lane" | "gap";
  i?: number;
}

/** 单侧左边缘的 x */
export function sideX(side: Side) {
  return side === "red" ? PAD + RULER_W : PAD + RULER_W + SIDE_W + GUTTER_W;
}

export function laneCellWidth(c: LaneCell): number {
  return c.k === "gap" ? TOP_GAP : c.k === "top" ? TOP_LANE_W : MAIN_LANE_W;
}

/** 一侧从左到右的轨道格子（表头、命中检测和坐标共用同一份顺序） */
export function laneCells(side: Side, layout: LaneLayout = "classic"): LaneCell[] {
  if (layout === "split") {
    return [
      { k: "top", i: 0 },
      ...[0, 1, 2, 3].map((i) => ({ k: "lane" as const, i })),
      { k: "top", i: 1 },
      ...[4, 5, 6].map((i) => ({ k: "lane" as const, i })),
      { k: "top", i: 2 },
    ];
  }
  return side === "red"
    ? [
        { k: "top", i: 0 },
        { k: "top", i: 1 },
        { k: "top", i: 2 },
        { k: "gap" },
        ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ k: "lane" as const, i })),
      ]
    : [
        ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ k: "lane" as const, i })),
        { k: "gap" },
        { k: "top", i: 0 },
        { k: "top", i: 1 },
        { k: "top", i: 2 },
      ];
}

function laneX(side: Side, kind: "top" | "lane", index: number, layout: LaneLayout): number {
  let x = sideX(side);
  for (const c of laneCells(side, layout)) {
    const w = laneCellWidth(c);
    if (c.k === kind && c.i === index) return x + w / 2;
    x += w;
  }
  return x;
}

/** 主轨道 0–6：0 在最左，6 在最右 */
export function mainLaneX(side: Side, lane: number, layout: LaneLayout = "classic") {
  return laneX(side, "lane", lane, layout);
}

/** 上排 0–2：0 在最左，2 在最右 */
export function topLaneX(side: Side, idx: number, layout: LaneLayout = "classic") {
  return laneX(side, "top", idx, layout);
}

/** 手动缩放：1 = 100%，滚轮/按钮改这里 */
let zoom = 1;

export function setZoom(z: number) {
  zoom = Math.min(4, Math.max(0.25, z));
}

/** 当前缩放下的 毫秒 → 像素 */
export function pxPerMs() {
  return (PX_PER_BEAT * zoom) / BEAT_MS;
}

/** 时间 → 屏幕 y（judgeY 是判定线的 y；now 是当前播放头时间） */
export function yFor(time: number, judgeY: number, now: number) {
  return judgeY - (time - now) * pxPerMs();
}
