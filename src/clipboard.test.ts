import { describe, expect, it } from "vitest";
import { copyNotes, pasteNotes } from "./clipboard";
import type { MNote } from "./project";

function note(over: Partial<MNote>): MNote {
  return { id: "a", side: "red", lane: 0, time: 1000, kind: "note", ...over } as MNote;
}

const notes = [
  note({ id: "a", time: 1000, lane: 1 }),
  note({ id: "b", time: 1500, lane: 3 }),
  note({ id: "c", time: 3000, lane: 5 }),
];

describe("copyNotes", () => {
  it("只复制选中的音符，并记录基准时间", () => {
    const clip = copyNotes(notes, ["a", "b"], [], [])!;
    expect(clip.notes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(clip.baseTime).toBe(1000);
  });

  it("只保留选中集合内部的连线与链", () => {
    const clip = copyNotes(
      notes,
      ["a", "b"],
      [
        { from: "a", to: "b" },
        { from: "a", to: "c" },
      ],
      [["a", "b"], ["b", "c"]],
    )!;
    expect(clip.links).toEqual([{ from: "a", to: "b" }]);
    expect(clip.chains).toEqual([["a", "b"]]);
  });

  it("没有选中返回 null", () => {
    expect(copyNotes(notes, [], [], [])).toBeNull();
  });
});

describe("pasteNotes", () => {
  const clip = copyNotes(notes, ["a", "b"], [{ from: "a", to: "b" }], [["a", "b"]])!;

  it("整体平移到新的基准时间，并换新 id", () => {
    const out = pasteNotes(clip, 5000, (i) => `p${i}`);
    expect(out.notes.map((n) => n.time)).toEqual([5000, 5500]);
    expect(out.notes.map((n) => n.id)).toEqual(["p0", "p1"]);
    expect(out.links).toEqual([{ from: "p0", to: "p1" }]);
    expect(out.chains).toEqual([["p0", "p1"]]);
  });

  it("轨道整体平移并夹在 0..6", () => {
    const out = pasteNotes(clip, 0, (i) => `q${i}`, 2);
    expect(out.notes.map((n) => n.lane)).toEqual([3, 5]);
    const capped = pasteNotes(clip, 0, (i) => `r${i}`, 10);
    expect(capped.notes.map((n) => n.lane)).toEqual([6, 6]);
  });

  it("slide 路径与 slideTo 一起平移", () => {
    const s = note({
      id: "s",
      kind: "slide",
      slidePath: [
        { lane: 1, time: 1000 },
        { lane: 3, time: 1200 },
      ],
      slideTo: { lane: 3, time: 1200 },
    });
    const c = copyNotes([s], ["s"], [], [])!;
    const out = pasteNotes(c, 4000, () => "z", 1);
    expect(out.notes[0].slidePath).toEqual([
      { lane: 2, time: 4000 },
      { lane: 4, time: 4200 },
    ]);
    expect(out.notes[0].slideTo).toEqual({ lane: 4, time: 4200 });
  });

  it("slideTo 也会被夹在 0..6（和 slidePath 一致）", () => {
    const s = note({
      id: "s",
      kind: "slide",
      lane: 5,
      slidePath: [
        { lane: 5, time: 1000 },
        { lane: 6, time: 1200 },
      ],
      slideTo: { lane: 6, time: 1200 },
    });
    const c = copyNotes([s], ["s"], [], [])!;
    const out = pasteNotes(c, 0, () => "z", 10);
    expect(out.notes[0].slidePath!.map((p) => p.lane)).toEqual([6, 6]);
    expect(out.notes[0].slideTo!.lane).toBe(6);
  });

  it("上排音符平移后夹在 0..2", () => {
    const top = note({ id: "t", top: true, lane: 1 });
    const c = copyNotes([top], ["t"], [], [])!;
    const out = pasteNotes(c, 0, () => "u", 2);
    expect(out.notes[0].lane).toBe(2);
  });
});
