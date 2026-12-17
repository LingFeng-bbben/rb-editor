import { describe, expect, it } from "vitest";
import { notesInRect } from "./boxSelect";
import { mainLaneX, topLaneX } from "./geometry";
import type { MNote } from "./project";

function note(over: Partial<MNote>): MNote {
  return { id: "n", side: "red", lane: 0, time: 1000, kind: "note", ...over } as MNote;
}

describe("notesInRect", () => {
  it("跨轨道、跨侧都能选中", () => {
    const notes = [
      note({ id: "r0", lane: 0 }),
      note({ id: "b5", side: "blue", lane: 5 }),
      note({ id: "out", lane: 6, time: 5000 }),
    ];
    const picked = notesInRect(notes, {
      x1: mainLaneX("red", 0),
      x2: mainLaneX("blue", 5),
      fromTime: 900,
      toTime: 1100,
    });
    expect(picked.map((n) => n.id).sort()).toEqual(["b5", "r0"]);
  });

  it("按时间范围过滤", () => {
    const notes = [note({ id: "a", time: 1000 }), note({ id: "b", time: 3000 })];
    const picked = notesInRect(notes, {
      x1: 0,
      x2: 2000,
      fromTime: 900,
      toTime: 1500,
    });
    expect(picked.map((n) => n.id)).toEqual(["a"]);
  });

  it("上排音符也参与框选", () => {
    const notes = [note({ id: "top", top: true, lane: 1 }), note({ id: "main", lane: 1 })];
    const picked = notesInRect(notes, {
      x1: topLaneX("red", 1),
      x2: mainLaneX("red", 1),
      fromTime: 0,
      toTime: 2000,
    });
    expect(picked.map((n) => n.id).sort()).toEqual(["main", "top"]);
  });

  it("矩形外的音符不选", () => {
    const notes = [note({ id: "in", lane: 2 }), note({ id: "out", lane: 6 })];
    const picked = notesInRect(notes, {
      x1: mainLaneX("red", 1),
      x2: mainLaneX("red", 3),
      fromTime: 0,
      toTime: 2000,
    });
    expect(picked.map((n) => n.id)).toEqual(["in"]);
  });

  it("结果按时间排序", () => {
    const notes = [note({ id: "late", time: 1200 }), note({ id: "early", time: 900 })];
    const picked = notesInRect(notes, { x1: 0, x2: 2000, fromTime: 0, toTime: 2000 });
    expect(picked.map((n) => n.id)).toEqual(["early", "late"]);
  });

  it("TOP 0123 TOP 456 TOP 排列下按新坐标框选", () => {
    const n = note({ id: "m0", lane: 0 });
    const x = mainLaneX("red", 0, "split");
    expect(
      notesInRect([n], { x1: x, x2: x, fromTime: 0, toTime: 2000 }, "split").map((v) => v.id),
    ).toEqual(["m0"]);
    expect(
      notesInRect(
        [n],
        { x1: mainLaneX("red", 0), x2: mainLaneX("red", 0), fromTime: 0, toTime: 2000 },
        "split",
      ),
    ).toHaveLength(0);
  });
});
