import { describe, expect, it } from "vitest";
import { chainCandidates, noteCenterX } from "./chainSelect";
import { laneCells, mainLaneX, topLaneX } from "./geometry";
import type { MNote } from "./project";

function note(over: Partial<MNote>): MNote {
  return { id: "n", side: "red", lane: 0, time: 1000, kind: "note", ...over } as MNote;
}

describe("chainCandidates", () => {
  it("可以框选不同轨道上的音符，按时间排序", () => {
    const notes = [
      note({ id: "a", lane: 5, time: 1100 }),
      note({ id: "b", lane: 0, time: 1000 }),
      note({ id: "c", lane: 2, time: 1200 }),
    ];
    const picked = chainCandidates(notes, {
      side: "red",
      top: false,
      x1: mainLaneX("red", 0),
      x2: mainLaneX("red", 5),
      fromTime: 900,
      toTime: 1300,
    });
    expect(picked.map((n) => n.id)).toEqual(["b", "a", "c"]);
  });

  it("只上下拖（宽度为 0）也能选中起点所在轨道", () => {
    const notes = [note({ id: "a", lane: 2 }), note({ id: "b", lane: 3 }), note({ id: "c", lane: 1 })];
    const picked = chainCandidates(notes, {
      side: "red",
      top: false,
      x1: mainLaneX("red", 2),
      x2: mainLaneX("red", 2),
      fromTime: 900,
      toTime: 1100,
    });
    expect(picked.map((n) => n.id)).toEqual(["a"]);
  });

  it("时间范围外的音符不选", () => {
    const notes = [note({ id: "a", lane: 1, time: 1000 }), note({ id: "b", lane: 2, time: 3000 })];
    const picked = chainCandidates(notes, {
      side: "red",
      top: false,
      x1: mainLaneX("red", 0),
      x2: mainLaneX("red", 6),
      fromTime: 900,
      toTime: 1500,
    });
    expect(picked.map((n) => n.id)).toEqual(["a"]);
  });

  it("只选同一侧、同一类轨道", () => {
    const notes = [
      note({ id: "red", lane: 1 }),
      note({ id: "blue", side: "blue", lane: 1 }),
      note({ id: "top", top: true, lane: 1 }),
    ];
    const picked = chainCandidates(notes, {
      side: "red",
      top: false,
      x1: mainLaneX("red", 0),
      x2: mainLaneX("red", 2),
      fromTime: 0,
      toTime: 2000,
    });
    expect(picked.map((n) => n.id)).toEqual(["red"]);
  });

  it("上排框选只选上排", () => {
    const notes = [note({ id: "top", top: true, lane: 1 }), note({ id: "main", lane: 1 })];
    const picked = chainCandidates(notes, {
      side: "red",
      top: true,
      x1: topLaneX("red", 0),
      x2: topLaneX("red", 2),
      fromTime: 0,
      toTime: 2000,
    });
    expect(picked.map((n) => n.id)).toEqual(["top"]);
  });

  it("noteCenterX 与轨道中心一致", () => {
    expect(noteCenterX(note({ lane: 4 }))).toBe(mainLaneX("red", 4));
    expect(noteCenterX(note({ top: true, lane: 2 }))).toBe(topLaneX("red", 2));
  });

  it("TOP 0123 TOP 456 TOP 排列使用同一套格子顺序并参与框选", () => {
    expect(
      laneCells("red", "split").map((c) =>
        c.k === "gap" ? "" : `${c.k === "top" ? "T" : "m"}${c.i}`,
      ),
    ).toEqual(["T0", "m0", "m1", "m2", "m3", "T1", "m4", "m5", "m6", "T2"]);
    const n = note({ id: "m4", lane: 4 });
    const x = mainLaneX("red", 4, "split");
    expect(noteCenterX(n, "split")).toBe(x);
    expect(x).not.toBe(mainLaneX("red", 4));
    const picked = chainCandidates(
      [n],
      { side: "red", top: false, x1: x, x2: x, fromTime: 0, toTime: 2000 },
      "split",
    );
    expect(picked.map((v) => v.id)).toEqual(["m4"]);
  });
});
