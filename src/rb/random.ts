/** 随机轨道分配：1P/2P 共用同一套按时间生成的随机结果；链/长按/slide 整段占轨 */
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

function conflictsOf(busy: Busy[], start: number, end: number): number[] {
  const conflicts = new Array(LANES).fill(0) as number[];
  for (const b of busy) {
    if (start < b.end && end > b.start) conflicts[b.lane] += 1;
  }
  return conflicts;
}

function pickLane(busy: Busy[], start: number, end: number, rnd: () => number): number {
  const conflicts = conflictsOf(busy, start, end);
  const minConflict = Math.min(...conflicts);
  const candidates: number[] = [];
  for (let lane = 0; lane < LANES; lane++) {
    if (conflicts[lane] === minConflict) candidates.push(lane);
  }
  return candidates[Math.floor(rnd() * candidates.length) % candidates.length];
}

/**
 * 把两侧的冲突数相加后选轨：只看「两侧都畅通」的轨道；
 * 1P / 2P 同时间配对时传入 rnd 相同的两部分，结果就会落到同一轨。
 */
function pickLaneAcross(
  parts: { busy: Busy[]; start: number; end: number }[],
  rnd: () => number,
): number {
  const conflicts = new Array(LANES).fill(0) as number[];
  for (const p of parts) {
    const c = conflictsOf(p.busy, p.start, p.end);
    for (let lane = 0; lane < LANES; lane++) conflicts[lane] += c[lane];
  }
  const minConflict = Math.min(...conflicts);
  const candidates: number[] = [];
  for (let lane = 0; lane < LANES; lane++) {
    if (conflicts[lane] === minConflict) candidates.push(lane);
  }
  return candidates[Math.floor(rnd() * candidates.length) % candidates.length];
}

/** 同一 seed / 时间 / 配对序号 → 同一随机序列（1P/2P 共用） */
function timeRng(seed: number, time: number, slot: number): () => number {
  let h =
    (seed | 0) ^
    Math.imul(Math.round(time) | 0, 0x9e3779b1) ^
    Math.imul(slot + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return mulberry32(h >>> 0);
}

interface RandomUnit {
  /** 配对用的时间（四舍五入到 ms） */
  time: number;
  noteIds: string[];
  start: number;
  end: number;
  chainSpan?: { start: number; end: number };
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
  // 上排音符只能是固定轨道（即使导入数据里带了 random 也清掉）
  const out = notes.map((n) => (n.top ? { ...n, random: false } : { ...n }));
  const byId = new Map(out.map((n) => [n.id, n]));
  const busy: Record<"red" | "blue", Busy[]> = { red: [], blue: [] };

  // 先按侧收集 chain 成员（chain 成员必须同轨）
  interface ChainInfo {
    side: "red" | "blue";
    members: MNote[];
    start: number;
    end: number;
  }
  const inChain = new Set<string>();
  const chainInfos: ChainInfo[] = [];
  for (const group of chains) {
    for (const side of ["red", "blue"] as const) {
      const members = group
        .map((id) => byId.get(id))
        .filter((n): n is MNote => !!n && n.side === side);
      if (members.length < 2) continue;
      members.sort((a, b) => a.time - b.time);
      for (const m of members) inChain.add(m.id);
      const last = members[members.length - 1];
      chainInfos.push({
        side,
        members,
        start: members[0].time - EDGE,
        end: last.time + spanOf(last) + EDGE,
      });
    }
  }

  // 固定轨道的非链音符先占位
  for (const n of out) {
    if (n.random || inChain.has(n.id)) continue;
    busy[n.side].push({ lane: n.lane, start: n.time - EDGE, end: n.time + spanOf(n) });
  }

  const units: RandomUnit[] = [];

  // 链：有固定成员就跟固定轨；全随机链作为整体参与配对
  for (const info of chainInfos) {
    const fixed = info.members.find((m) => !m.random);
    if (fixed) {
      const lane = fixed.lane;
      for (const m of info.members) {
        m.lane = lane;
        busy[info.side].push({ lane, start: m.time - EDGE, end: m.time + spanOf(m) });
      }
      busy[info.side].push({ lane, start: info.start, end: info.end });
      continue;
    }
    units.push({
      time: Math.round(info.members[0].time),
      noteIds: info.members.map((m) => m.id),
      start: info.start,
      end: info.end,
      chainSpan: { start: info.start, end: info.end },
    });
  }

  // 其余随机单音符（slide 不参与随机重排）
  for (const n of out) {
    if (!n.random || inChain.has(n.id) || n.kind === "slide") continue;
    units.push({
      time: Math.round(n.time),
      noteIds: [n.id],
      start: n.time - EDGE,
      end: n.time + spanOf(n),
    });
  }

  // 按时间分组，两侧同一时间按序号配对，共用同一个随机数
  const byTime = new Map<number, { red: RandomUnit[]; blue: RandomUnit[] }>();
  for (const u of units) {
    const side = byId.get(u.noteIds[0])!.side;
    let group = byTime.get(u.time);
    if (!group) {
      group = { red: [], blue: [] };
      byTime.set(u.time, group);
    }
    group[side].push(u);
  }

  const times = [...byTime.keys()].sort((a, b) => a - b);
  for (const time of times) {
    const group = byTime.get(time)!;
    for (const side of ["red", "blue"] as const) {
      group[side].sort(
        (a, b) =>
          a.start - b.start ||
          a.end - b.end ||
          a.noteIds[0].localeCompare(b.noteIds[0]),
      );
    }

    const slotCount = Math.max(group.red.length, group.blue.length);
    for (let slot = 0; slot < slotCount; slot++) {
      const red = group.red[slot];
      const blue = group.blue[slot];
      const rnd = timeRng(seed || 1, time, slot);
      const parts: { busy: Busy[]; start: number; end: number }[] = [];
      if (red) parts.push({ busy: busy.red, start: red.start, end: red.end });
      if (blue) parts.push({ busy: busy.blue, start: blue.start, end: blue.end });
      const lane = pickLaneAcross(parts, rnd);

      for (const unit of [red, blue]) {
        if (!unit) continue;
        const side = byId.get(unit.noteIds[0])!.side;
        for (const id of unit.noteIds) {
          const n = byId.get(id)!;
          n.lane = lane;
          busy[side].push({ lane, start: n.time - EDGE, end: n.time + spanOf(n) });
        }
        if (unit.chainSpan) busy[side].push({ lane, ...unit.chainSpan });
      }
    }
  }

  return out;
}
