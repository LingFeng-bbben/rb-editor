import { describe, expect, it } from "vitest";
import type { MNote } from "./project";
import { autoReflect } from "./reflectAuto";

const bpmEvents = [{ time: 0, bpm: 120 }]; // 1 拍 = 500ms

function note(patch: Partial<MNote> & Pick<MNote, "id" | "side" | "time">): MNote {
  return {
    lane: 0,
    kind: "note",
    vo: true,
    fly: 2500,
    ...patch,
  };
}

describe("autoReflect", () => {
  it("在另一侧的普通音符中匹配最晚的源，并把目标 fly 改成命中时间差", () => {
    const target = note({ id: "t", side: "blue", time: 5000, fly: 2500 });
    const oldSource = note({ id: "old", side: "red", time: 2500 });
    const newer = note({ id: "newer", side: "red", time: 2600 });
    const top = note({ id: "top", side: "red", time: 2700, top: true });
    const long = note({ id: "long", side: "red", time: 2800, kind: "long" });
    const slide = note({ id: "slide", side: "red", time: 2900, kind: "slide" });
    const sameSide = note({ id: "same", side: "blue", time: 2950 });

    const result = autoReflect({
      notes: [target, oldSource, newer, top, long, slide, sameSide],
      links: [],
      chains: [],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.links).toEqual([{ from: "newer", to: "t" }]);
    expect(result.notes.find((n) => n.id === "t")?.fly).toBe(2400); // 5000 - 2600
    expect(result.changed).toBe(true);
  });

  it("忽略窗口外、同侧、上排、长按和 slide 的源；找不到源时不连线也不改 fly", () => {
    const target = note({ id: "t", side: "red", time: 5000, fly: 2500 });
    const tooEarly = note({ id: "early", side: "blue", time: 2494 }); // 超出 0.01 拍容差 1ms
    const sameSide = note({ id: "same", side: "red", time: 2500 });
    const top = note({ id: "top", side: "blue", time: 2600, top: true });
    const long = note({ id: "long", side: "blue", time: 2700, kind: "long" });
    const slide = note({ id: "slide", side: "blue", time: 2800, kind: "slide" });
    const links = [{ from: "early", to: "t" }];

    const result = autoReflect({
      notes: [target, tooEarly, sameSide, top, long, slide],
      links,
      chains: [],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.links).toEqual([]);
    expect(result.notes.find((n) => n.id === "t")?.fly).toBe(2500);
    expect(result.changed).toBe(true);
  });

  it("搜索窗口以目标当前下落时间为基准，允许源落在起飞点前 0.01 拍内", () => {
    // 目标起飞点 = 5000 - 2500 = 2500ms；2496ms 在 0.01 拍（5ms）容差内。
    const target = note({ id: "t", side: "blue", time: 5000, fly: 2500 });
    const source = note({ id: "s", side: "red", time: 2496 });

    const result = autoReflect({
      notes: [target, source],
      links: [],
      chains: [],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.links).toEqual([{ from: "s", to: "t" }]);
    expect(result.notes.find((n) => n.id === "t")?.fly).toBe(2504);
  });

  it("直着下落（voFlag=0）的目标也参与自动配对，只跳过 slide", () => {
    const target = note({ id: "t", side: "blue", time: 5000, fly: 2500, vo: false });
    const source = note({ id: "s", side: "red", time: 2500 });

    const result = autoReflect({
      notes: [target, source],
      links: [],
      chains: [],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.links).toEqual([{ from: "s", to: "t" }]);
  });

  it("链式音符沿用前一个链成员的源，不会自己再搜索", () => {
    const target1 = note({ id: "t1", side: "blue", time: 5000, fly: 2500 });
    const target2 = note({ id: "t2", side: "blue", time: 5500, fly: 2500 });
    const source1 = note({ id: "s1", side: "red", time: 2500 });
    const source2 = note({ id: "s2", side: "red", time: 3000 });

    const result = autoReflect({
      notes: [target1, target2, source1, source2],
      links: [],
      chains: [["t1", "t2"]],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.links).toEqual([
      { from: "s1", to: "t1" },
      { from: "s1", to: "t2" },
    ]);
    expect(result.notes.find((n) => n.id === "t2")?.fly).toBe(3000); // 5500 - 2500
  });

  it("保留 slide 目标已有连线，不参与自动配对", () => {
    const source = note({ id: "s", side: "red", time: 2500 });
    const slide = note({
      id: "sl",
      side: "blue",
      time: 5000,
      kind: "slide",
      slidePath: [{ lane: 0, time: 2000 }],
    });
    const target = note({ id: "t", side: "blue", time: 5000, fly: 2500 });
    const links = [{ from: "s", to: "sl" }];

    const result = autoReflect({
      notes: [source, slide, target],
      links,
      chains: [],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.links).toContainEqual({ from: "s", to: "sl" });
    expect(result.links).toContainEqual({ from: "s", to: "t" });
  });

  it("没有变化时复用原来的 notes 和 links 引用", () => {
    const target = note({ id: "t", side: "blue", time: 5000, fly: 2500 });
    const source = note({ id: "s", side: "red", time: 2500 });
    const notes = [target, source];
    const links = [{ from: "s", to: "t" }];

    const result = autoReflect({
      notes,
      links,
      chains: [],
      bpmEvents,
      fallbackFly: 2400,
    });

    expect(result.changed).toBe(false);
    expect(result.notes).toBe(notes);
    expect(result.links).toBe(links);
  });
});
