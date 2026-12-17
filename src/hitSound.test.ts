import { describe, expect, it } from "vitest";
import { hitSoundEvents, toggleSideSound } from "./hitSound";
import type { MNote } from "./project";

function note(over: Partial<MNote>): MNote {
  return {
    id: "n",
    side: "red",
    lane: 0,
    time: 0,
    kind: "note",
    ...over,
  } as MNote;
}

describe("hitSoundEvents", () => {
  it("两侧都关闭时不产生事件", () => {
    expect(hitSoundEvents([note({ time: 1000 })], null)).toEqual([]);
  });

  it("开启侧有 note 时只播自己的音，同时间的另一侧不重复", () => {
    const notes = [
      note({ id: "r1", time: 1000 }),
      note({ id: "r2", time: 1000 }),
      note({ id: "b1", side: "blue", time: 1000 }),
    ];
    expect(hitSoundEvents(notes, "red")).toEqual([{ time: 1000, kind: "own", side: "red" }]);
  });

  it("只有另一侧有 note 时作为补音", () => {
    const notes = [note({ id: "b", side: "blue", time: 1000 })];
    expect(hitSoundEvents(notes, "red")).toEqual([{ time: 1000, kind: "supplement", side: "blue" }]);
    expect(hitSoundEvents(notes, "blue")).toEqual([{ time: 1000, kind: "own", side: "blue" }]);
  });

  it("多个时间点按时间排序，开启 2P 时对称", () => {
    const notes = [
      note({ id: "r", side: "red", time: 2000 }),
      note({ id: "b", side: "blue", time: 1000 }),
      note({ id: "r2", side: "red", time: 1000 }),
    ];
    expect(hitSoundEvents(notes, "blue")).toEqual([
      { time: 1000, kind: "own", side: "blue" },
      { time: 2000, kind: "supplement", side: "red" },
    ]);
  });

  it("slide 的每个节点也参与，且同一时间合并", () => {
    const slide = note({
      id: "s",
      side: "blue",
      kind: "slide",
      time: 1000,
      slidePath: [
        { lane: 0, time: 1000 },
        { lane: 1, time: 1500 },
      ],
    });
    expect(hitSoundEvents([slide], "red")).toEqual([
      { time: 1000, kind: "supplement", side: "blue" },
      { time: 1500, kind: "supplement", side: "blue" },
    ]);
  });
});

describe("toggleSideSound", () => {
  it("最多只开一侧，再点一次可以全部关闭", () => {
    const off = { red: false, blue: false };
    expect(toggleSideSound(off, "red")).toEqual({ red: true, blue: false });
    expect(toggleSideSound({ red: true, blue: false }, "blue")).toEqual({ red: false, blue: true });
    expect(toggleSideSound({ red: false, blue: true }, "blue")).toEqual({
      red: false,
      blue: false,
    });
    expect(toggleSideSound({ red: false, blue: true }, "red")).toEqual({ red: true, blue: false });
  });
});
