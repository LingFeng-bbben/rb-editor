/* 把解析出来的 RBFF 谱面转成编辑器内部模型 */
import type { RbChart } from "./rbff";
import type { MNote } from "../mock";
import { assignRandomLanes } from "./random";

export function chartToNotes(chart: RbChart, seed = 1): MNote[] {
  // 被别的音符反射到的目标（不是所有派生音符）
  const targets = new Set<number>();
  for (const n of chart.notes) for (const t of n.reflect) targets.add(t);

  const out: MNote[] = [];
  for (const n of chart.notes) {
    const top = n.isTop === 1;
    const isRandom = n.position === 0xffff || n.position > 6;
    if (!isRandom && n.position < 0) continue;
    let kind: MNote["kind"] = "note";
    if (n.type === 1 && n.longTime > 0) kind = "long";
    else if (n.type === 2) kind = "slide";

    out.push({
      id: `n${n.number}`,
      side: n.color === 0 ? "red" : "blue",
      lane: isRandom ? 0 : n.position,
      top,
      time: n.hitTime || n.startTime,
      kind,
      longTime: n.longTime,
      vo: n.voFlag === 2,
      random: isRandom,
      target: targets.has(n.number),
    });
  }
  return assignRandomLanes(out, seed);
}

/** 反射配对：源 → 目标 */
export function chartLinks(chart: RbChart) {
  const out: { from: string; to: string }[] = [];
  for (const n of chart.notes) for (const t of n.reflect) out.push({ from: `n${n.number}`, to: `n${t}` });
  return out;
}
