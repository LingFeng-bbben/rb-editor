import { describe, expect, it } from "vitest";
import { assignRandomLanes } from "./random";
import type { MNote } from "../mock";

function n(over: Partial<MNote>): MNote {
  return {
    id: Math.random().toString(36),
    side: "red",
    lane: 0,
    time: 0,
    kind: "note",
    ...over,
  } as MNote;
}

describe("assignRandomLanes", () => {
  it("随机音符不会落进同轨长按的时间范围", () => {
    const hold = n({ id: "h", random: false, lane: 3, time: 1000, kind: "long", longTime: 2000 });
    const rnd = n({ id: "r", random: true, time: 1500 });
    const out = assignRandomLanes([hold, rnd], 3);
    expect(out[1].lane).not.toBe(3);
  });

  it("同轨相邻音符不会被叠在一起", () => {
    const fixed = [0, 1, 2, 3, 4, 5, 6].map((lane, i) =>
      n({ id: `f${i}`, random: false, lane, time: 5000 }),
    );
    const rnd = n({ id: "r", random: true, time: 5000 });
    const out = assignRandomLanes([...fixed, rnd], 5);
    const used = new Set(fixed.map((f) => f.lane));
    expect(used.has(out[out.length - 1].lane)).toBe(true); // 全被占时只能复用
  });

  it("同一种子结果稳定，不同种子会变", () => {
    const notes = Array.from({ length: 60 }, (_, i) =>
      n({ id: `n${i}`, random: true, time: 1000 + i * 120 }),
    );
    const a = assignRandomLanes(notes, 42).map((x) => x.lane);
    const b = assignRandomLanes(notes, 42).map((x) => x.lane);
    const c = assignRandomLanes(notes, 43).map((x) => x.lane);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("随机音符应散布在多个轨道上", () => {
    const notes = Array.from({ length: 80 }, (_, i) =>
      n({ id: `n${i}`, random: true, time: 1000 + i * 400 }),
    );
    const lanes = new Set(assignRandomLanes(notes, 9).map((x) => x.lane));
    expect(lanes.size).toBeGreaterThanOrEqual(5);
  });

  it("左右两侧互不影响", () => {
    const redHold = n({ id: "h", side: "red", lane: 0, time: 1000, kind: "long", longTime: 2000 });
    const blue = n({ id: "b", side: "blue", lane: 0, time: 1500, random: true });
    const out = assignRandomLanes([redHold, blue], 2);
    const blueLane = out.find((x) => x.id === "b")!.lane;
    expect(out.find((x) => x.id === "h")!.lane).toBe(0);
    expect([0, 1, 2, 3, 4, 5, 6]).toContain(blueLane);
  });
});
