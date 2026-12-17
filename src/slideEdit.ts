import type { MNote } from "./project";

/** slide 的节点列表（含头）；没有路径时就只有头一个点 */
export function slideNodes(n: MNote): { lane: number; time: number }[] {
  if (n.slidePath && n.slidePath.length) return n.slidePath;
  return [{ lane: n.lane, time: n.time }];
}

/** 往路径末尾追加一段（时间不早于上一个点）；slide 不支持随机轨道 */
export function appendSlideNode(n: MNote, lane: number, time: number): MNote {
  const path = [...slideNodes(n)];
  const last = path[path.length - 1];
  const t = Math.max(time, last.time + 1);
  path.push({ lane, time: t });
  return {
    ...n,
    kind: "slide",
    slidePath: path,
    slideTo: path[path.length - 1],
    random: false,
  };
}

/**
 * 删除第 index 个节点（0 是头）。
 * 删除头时下一个节点成为新头；删到只剩一个点就退回普通音符。
 */
export function removeSlideNode(n: MNote, index: number): MNote {
  const path = [...slideNodes(n)];
  if (index < 0 || index >= path.length || path.length < 2) return n;
  path.splice(index, 1);
  const head = path[0];
  if (path.length < 2) {
    const { slidePath: _path, slideTo: _to, ...rest } = n;
    void _path;
    void _to;
    return { ...rest, kind: "note", lane: head.lane, time: head.time };
  }
  return {
    ...n,
    kind: "slide",
    lane: head.lane,
    time: head.time,
    slidePath: path,
    slideTo: path[path.length - 1],
  };
}

/** 找离 (lane, time) 最近的节点下标（只在同一轨道上找） */
export function findSlideNode(n: MNote, lane: number, time: number, tolMs: number): number {
  const path = slideNodes(n);
  let best = -1;
  let bestD = tolMs;
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p.lane !== lane) continue;
    const d = Math.abs(p.time - time);
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}
