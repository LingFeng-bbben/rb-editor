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

export function assignRandomLanes(notes: MNote[], seed: number): MNote[] {
  const rnd = mulberry32(seed || 1);
  const out = notes.map((n) => ({ ...n }));

  for (const side of ["red", "blue"] as const) {
    const mine = out.filter((n) => n.side === side);
    // 已占用的区间
    const busy: { lane: number; start: number; end: number }[] = [];
    for (const n of mine) {
      if (!n.random) busy.push({ lane: n.lane, start: n.time - 40, end: n.time + spanOf(n) });
    }

    const randoms = mine.filter((n) => n.random).sort((a, b) => a.time - b.time);
    for (const n of randoms) {
      const start = n.time - 40;
      const end = n.time + spanOf(n);
      const free: number[] = [];
      for (let lane = 0; lane < 7; lane++) {
        const hit = busy.some((b) => b.lane === lane && start < b.end && end > b.start);
        if (!hit) free.push(lane);
      }
      let lane: number;
      if (free.length) {
        lane = free[Math.floor(rnd() * free.length)];
      } else {
        // 全占满：挑当前最空闲的轨道
        const load = new Map<number, number>();
        for (let l = 0; l < 7; l++) load.set(l, 0);
        for (const b of busy) if (start < b.end && end > b.start) load.set(b.lane, (load.get(b.lane) ?? 0) + 1);
        lane = [...load.entries()].sort((a, b) => a[1] - b[1])[0][0];
      }
      n.lane = lane;
      busy.push({ lane, start, end });
    }
  }
  return out;
}
