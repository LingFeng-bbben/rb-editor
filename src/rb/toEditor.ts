/* 把解析出来的 RBFF 谱面转成编辑器内部模型 */
import type { RbChart, RbNote } from "./rbff";
import type { MNote } from "../mock";
import { assignRandomLanes } from "./random";

export function chartToNotes(chart: RbChart, seed = 1): MNote[] {
  // 被别的音符反射到的目标（不是所有派生音符）
  const targets = new Set<number>();
  for (const n of chart.notes) for (const t of n.reflect) targets.add(t);

  // 轨道信息各家版本不一样：
  // - v13+：position = 0..6，随机用 0xFFFF
  // - v11：主轨音符根本不存轨道（position 恒 0），上排才存 0..2，只能整体随机
  const positionRandom = chart.notes.some((n) => n.position === 0xffff);
  const noMainLanes = chart.version <= 11;
  const randomOf = (n: RbNote) => {
    if (n.isTop === 1) return false; // 上排轨道总是固定
    if (noMainLanes) return true;
    return positionRandom ? n.position === 0xffff : (n.flags & 0x10) !== 0;
  };

  // slide 节点表：note 编号 → 各段（lane / time）
  const segsByNote = new Map<number, { seg: number; lane: number; time: number }[]>();
  for (const s of chart.slides) {
    const list = segsByNote.get(s.number) ?? [];
    list.push({ seg: s.seg, lane: s.lane, time: s.time });
    segsByNote.set(s.number, list);
  }

  const out: MNote[] = [];
  for (const n of chart.notes) {
    const top = n.isTop === 1;
    const isRandom = randomOf(n) || n.position > 6;
    if (!isRandom && n.position < 0) continue;
    let kind: MNote["kind"] = "note";
    if (n.type === 1 && n.longTime > 0) kind = "long";
    else if (n.type === 2) kind = "slide";

    const item: MNote = {
      id: `n${n.number}`,
      side: n.color === 0 ? "red" : "blue",
      lane: isRandom ? 0 : n.position,
      top,
      time: n.hitTime || n.startTime,
      kind,
      longTime: n.longTime,
      vo: n.voFlag === 2,
      voDir: n.voFlag === 2 ? n.position : undefined,
      random: isRandom,
      target: targets.has(n.number),
    };

    if (kind === "slide") {
      const segs = (segsByNote.get(n.number) ?? []).slice().sort((a, b) => a.seg - b.seg);
      const startLane = n.position <= 6 ? n.position : segs[0]?.lane ?? 0;
      // 段表里的时间相对 spawn，整体平移到 hit 之后，路径才是音符前方的轨迹
      const lead = (n.hitTime || n.startTime) - n.startTime;
      const path = [
        { lane: startLane, time: n.startTime + lead },
        ...segs.map((s) => ({ lane: s.lane, time: s.time + lead })),
      ];
      if (path.length >= 2) {
        item.slidePath = path;
        item.slideTo = path[path.length - 1];
        item.lane = startLane;
        item.random = false;
      }
    }

    out.push(item);
  }
  return assignRandomLanes(out, seed, chartChains(chart));
}

/** RBFF 的 chain 块（flags & 0x08）→ 分组 */
export function chartChains(chart: RbChart): string[][] {
  const nextOf = new Map<number, number>();
  const hasPrev = new Set<number>();
  for (const n of chart.notes) {
    if (!n.chain) continue;
    if (n.chain.last !== 0xffff) hasPrev.add(n.number);
    if (n.chain.next !== 0xffff) nextOf.set(n.number, n.chain.next);
  }
  const groups: string[][] = [];
  const seen = new Set<number>();
  for (const n of chart.notes) {
    if (!n.chain || seen.has(n.number) || hasPrev.has(n.number)) continue;
    const group: string[] = [];
    let cur: number | undefined = n.number;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      group.push(`n${cur}`);
      cur = nextOf.get(cur);
    }
    if (group.length >= 2) groups.push(group);
  }
  return groups;
}

/** 同侧同时押：同一侧、同一时间（±1ms）有 2 个以上音符 */
export function markSim(notes: MNote[]): MNote[] {
  const counts = new Map<string, number>();
  for (const n of notes) {
    const k = `${n.side}:${Math.round(n.time)}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let dirty = false;
  const out = notes.map((n) => {
    const sim = (counts.get(`${n.side}:${Math.round(n.time)}`) ?? 0) > 1;
    if (sim === !!n.sim) return n;
    dirty = true;
    return { ...n, sim };
  });
  return dirty ? out : notes;
}

/** 反射配对：源 → 目标 */
export function chartLinks(chart: RbChart) {
  const out: { from: string; to: string }[] = [];
  for (const n of chart.notes) for (const t of n.reflect) out.push({ from: `n${n.number}`, to: `n${t}` });
  return out;
}
