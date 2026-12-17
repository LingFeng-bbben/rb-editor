import type { MNote } from "./project";
import type { LaneLayout, Side } from "./geometry";
import { MAIN_LANE_W, mainLaneX, topLaneX } from "./geometry";

export interface ChainRect {
  side: Side;
  /** 只选上排（true）还是主轨（false），和框选起点一致 */
  top: boolean;
  /** 场内的 x 坐标（不是 clientX） */
  x1: number;
  x2: number;
  fromTime: number;
  toTime: number;
}

/** 音符在场地里的横向中心 */
export function noteCenterX(n: MNote, layout: LaneLayout = "classic"): number {
  return n.top ? topLaneX(n.side, n.lane, layout) : mainLaneX(n.side, n.lane, layout);
}

/**
 * 框选 chain 候选：同一侧、同类轨道、落在矩形内的音符。
 * 左右各放宽半条轨道，这样「只上下拖、不左右拖」也能选中起点所在轨道。
 * 结果按时间排序（同一时间按轨道），链的顺序就是时间顺序。
 */
export function chainCandidates(
  notes: MNote[],
  rect: ChainRect,
  layout: LaneLayout = "classic",
): MNote[] {
  const xlo = Math.min(rect.x1, rect.x2) - MAIN_LANE_W / 2;
  const xhi = Math.max(rect.x1, rect.x2) + MAIN_LANE_W / 2;
  const tA = Math.min(rect.fromTime, rect.toTime);
  const tB = Math.max(rect.fromTime, rect.toTime);
  return notes
    .filter((n) => n.side === rect.side && (rect.top ? !!n.top : !n.top))
    .filter((n) => {
      const x = noteCenterX(n, layout);
      return x >= xlo && x <= xhi;
    })
    .filter((n) => n.time >= tA && n.time <= tB)
    .sort((a, z) => a.time - z.time || a.lane - z.lane);
}
