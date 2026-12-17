/** 随机轨道分配：链/长按/slide 整段占轨，其余音符避开 */
import type { MNote } from "../project";
import { noteEnd } from "../notes";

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
  return Math.max(120, noteEnd(n) - n.time + 120);
}

const LANES = 7;
const EDGE = 40;

interface Busy {
  lane: number;
  start: number;
  end: number;
}

function pickLane(busy: Busy[], start: number, end: number, rnd: () => number): number {
  const conflicts = new Array(LANES).fill(0) as number[];
  for (const b of busy) {
    if (start < b.end && end > b.start) conflicts[b.lane] += 1;
  }
  const minConflict = Math.min(...conflicts);
  const candidates: number[] = [];
  for (let lane = 0; lane < LANES; lane++) {
    if (conflicts[lane] === minConflict) candidates.push(lane);
  }
  return candidates[Math.floor(rnd() * candidates.length) % candidates.length];
}

/** 给一颗新音符挑一条没被占用的轨道（长按/音符/slide 都算占用） */
export function pickFreeLane(
  notes: MNote[],
  side: "red" | "blue",
  time: number,
  rnd: () => number = Math.random,
): number {
  const busy: Busy[] = [];
  for (const n of notes) {
    if (n.side !== side) continue;
    const start = n.time - EDGE;
    const end = n.time + spanOf(n);
    if (end < time - EDGE * 2 || start > time + EDGE * 2) continue; // 只考虑附近
    busy.push({ lane: n.lane, start, end });
  }
  return pickLane(busy, time - EDGE, time + EDGE, rnd);
}

export function assignRandomLanes(
  notes: MNote[],
  seed: number,
  chains: string[][] = [],
): MNote[] {
  const rnd = mulberry32(seed || 1);
  // 上排音符只能是固定轨道（即使导入数据里带了 random 也清掉）
  const out = notes.map((n) => (n.top ? { ...n, random: false } : { ...n }));
  const byId = new Map(out.map((n) => [n.id, n]));

  for (const side of ["red", "blue"] as const) {
    const mine = out.filter((n) => n.side === side);
    const inChain = new Set<string>();
    const chainSpans: { members: MNote[]; start: number; end: number }[] = [];

    for (const group of chains) {
      const members = group
        .map((id) => byId.get(id))
        .filter((n): n is MNote => !!n && n.side === side);
      if (members.length < 2) continue;
      members.sort((a, b) => a.time - b.time);
      for (const m of members) inChain.add(m.id);
      const last = members[members.length - 1];
      chainSpans.push({
        members,
        start: members[0].time - EDGE,
        end: last.time + spanOf(last) + EDGE,
      });
    }
    chainSpans.sort((a, b) => a.start - b.start);

    const busy: Busy[] = [];
    // 固定轨道的音符（含 slide）先占位；链成员和随机音符单独处理
    for (const n of mine) {
      if (n.random || inChain.has(n.id)) continue;
      busy.push({ lane: n.lane, start: n.time - EDGE, end: n.time + spanOf(n) });
    }

    // 1) 链整段占一条轨道：链里有固定轨道就跟随，否则整条链一起挑
    for (const span of chainSpans) {
      const fixed = span.members.find((m) => !m.random);
      const lane = fixed ? fixed.lane : pickLane(busy, span.start, span.end, rnd);
      for (const m of span.members) {
        m.lane = lane;
        busy.push({ lane, start: m.time - EDGE, end: m.time + spanOf(m) });
      }
      // 链占整段：链内空隙也不让给别的随机音符
      busy.push({ lane, start: span.start, end: span.end });
    }

    // 2) 其余随机音符
    const randoms = mine
      .filter((n) => n.random && !inChain.has(n.id) && n.kind !== "slide")
      .sort((a, b) => a.time - b.time);
    for (const n of randoms) {
      const start = n.time - EDGE;
      const end = n.time + spanOf(n);
      const lane = pickLane(busy, start, end, rnd);
      n.lane = lane;
      busy.push({ lane, start, end });
    }
  }

  return out;
}
