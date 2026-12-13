import type { MNote } from "./project";

export interface ChainPlan {
  ok: boolean;
  /** 按时间排好序的成员 id */
  group: string[];
  /** 需要收拢到同一轨道的随机音符：id → lane */
  relane: Record<string, number>;
  error: string | null;
}

/**
 * chain 的规则：所有成员必须在同一条轨道上。
 * - 选中的非随机音符如果跨轨，直接判不合法；
 * - 随机音符保持 random（导出仍是 0xFFFF），但预览轨道会被收拢到同一条轨；
 * - 有非随机音符时以它的轨道为准，全是随机时以最早那颗的轨道为准。
 */
export function planChain(notes: MNote[], ids: string[]): ChainPlan {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const members = ids
    .map((id) => byId.get(id))
    .filter((n): n is MNote => !!n)
    .sort((a, b) => a.time - b.time || a.lane - b.lane);
  if (members.length < 2) {
    return { ok: false, group: [], relane: {}, error: "chain 至少需要两颗音符" };
  }
  const fixed = members.filter((n) => !n.random);
  const lanes = [...new Set(fixed.map((n) => n.lane))].sort((a, b) => a - b);
  if (lanes.length > 1) {
    return {
      ok: false,
      group: [],
      relane: {},
      error: `chain 必须同轨：选中的非随机音符在 ${lanes.map((l) => l + 1).join("、")} 轨`,
    };
  }
  const lane = lanes.length ? lanes[0] : members[0].lane;
  const relane: Record<string, number> = {};
  for (const n of members) {
    if (n.random && n.lane !== lane) relane[n.id] = lane;
  }
  return { ok: true, group: members.map((n) => n.id), relane, error: null };
}
