/* 随机轨道分配：同一轨道上不能和长按/其他音符重叠 */
import type { MNote } from "../mock";

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 音符在轨道上占用的时间区间长度（毫秒） */
function spanOf(n: MNote) {
  if (n.kind === "long") return (n.longTime ?? 0) + 120;
  return 120;
}

export function assignRandomLanes(
  notes: MNote[],
  seed: number,
  chains: string[][] = [],
): MNote[] {
  const rnd = mulberry32(seed || 1);
  const out = notes.map((n) => ({ ...n }));

  // 链：只有链头参与随机，后面的音符跟随链头轨道
  const headOf = new Map<string, string>();
  for (const group of chains) {
    for (let i = 1; i < group.length; i++) headOf.set(group[i], group[0]);
  }
  const laneById = new Map<string, number>();

  for (const side of ["red", "blue"] as const) {
    const mine = out.filter((n) => n.side === side);
    const busy: { lane: number; start: number; end: number }[] = [];
    for (const n of mine) {
      if (!n.random) {
        busy.push({ lane: n.lane, start: n.time - 40, end: n.time + spanOf(n) });
        laneById.set(n.id, n.lane);
      }
    }

    const randoms = mine.filter((n) => n.random).sort((a, b) => a.time - b.time);
    for (const n of randoms) {
      const start = n.time - 40;
      const end = n.time + spanOf(n);

      // 链里除链头外的音符：直接用链头的轨道
      const head = headOf.get(n.id);
      const forced = head !== undefined ? laneById.get(head) : undefined;
      if (forced !== undefined) {
        n.lane = forced;
        busy.push({ lane: forced, start, end });
        continue;
      }

      // 每条轨道的冲突数，取冲突最少的那些随机挑一条
      const conflicts = new Array(7).fill(0) as number[];
      for (const b of busy) {
        if (start < b.end && end > b.start) conflicts[b.lane] += 1;
      }
      const minConflict = Math.min(...conflicts);
      const candidates: number[] = [];
      for (let lane = 0; lane < 7; lane++) {
        if (conflicts[lane] === minConflict) candidates.push(lane);
      }
      const lane = candidates[Math.floor(rnd() * candidates.length) % candidates.length];
      n.lane = lane;
      laneById.set(n.id, lane);
      busy.push({ lane, start, end });
    }
  }
  return out;
}
