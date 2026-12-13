import { describe, expect, it } from "vitest";
import { planChain } from "./chainPlan";
import type { MNote } from "./project";

function note(over: Partial<MNote>): MNote {
  return { id: "n", side: "red", lane: 0, time: 1000, kind: "note", ...over } as MNote;
}

describe("planChain", () => {
  it("全随机音符：收拢到同一条轨，保持随机", () => {
    const notes = [
      note({ id: "a", lane: 0, time: 1000, random: true }),
      note({ id: "b", lane: 3, time: 1200, random: true }),
      note({ id: "c", lane: 5, time: 1100, random: true }),
    ];
    const plan = planChain(notes, ["c", "a", "b"]);
    expect(plan.ok).toBe(true);
    expect(plan.group).toEqual(["a", "c", "b"]); // 按时间排序
    expect(plan.relane).toEqual({ b: 0, c: 0 });
  });

  it("非随机音符同轨：合法，随机成员跟着收拢", () => {
    const notes = [
      note({ id: "a", lane: 2 }),
      note({ id: "b", lane: 4, random: true }),
      note({ id: "c", lane: 2 }),
    ];
    const plan = planChain(notes, ["a", "b", "c"]);
    expect(plan.ok).toBe(true);
    expect(plan.relane).toEqual({ b: 2 });
  });

  it("非随机音符跨轨：不合法", () => {
    const notes = [note({ id: "a", lane: 0 }), note({ id: "b", lane: 4 })];
    const plan = planChain(notes, ["a", "b"]);
    expect(plan.ok).toBe(false);
    expect(plan.error).toContain("同轨");
    expect(plan.group).toEqual([]);
  });

  it("只有一颗音符：不合法", () => {
    expect(planChain([note({ id: "a" })], ["a"]).ok).toBe(false);
  });

  it("找不到的 id 会被忽略", () => {
    const notes = [note({ id: "a" }), note({ id: "b", time: 2000 })];
    const plan = planChain(notes, ["a", "zz", "b"]);
    expect(plan.ok).toBe(true);
    expect(plan.group).toEqual(["a", "b"]);
  });
});
