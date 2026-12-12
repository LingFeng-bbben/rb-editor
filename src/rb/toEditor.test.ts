import { describe, expect, it } from "vitest";
import { markSim, chartChains, chartToNotes } from "./toEditor";
import type { RbChart, RbNote } from "./rbff";
import type { MNote } from "../mock";

function note(over: Partial<MNote>): MNote {
  return {
    id: "x",
    side: "red",
    lane: 0,
    time: 0,
    kind: "note",
    ...over,
  } as MNote;
}

describe("markSim", () => {
  it("同侧同时间的两颗 + 单颗：只有那两颗被标记", () => {
    const notes = [
      note({ id: "a", time: 1000 }),
      note({ id: "b", time: 1000 }),
      note({ id: "c", time: 2000 }),
    ];
    const out = markSim(notes);
    expect(out.filter((n) => n.sim).map((n) => n.id)).toEqual(["a", "b"]);
  });

  it("异侧同时间不算双压", () => {
    const notes = [
      note({ id: "a", time: 1000, side: "red" }),
      note({ id: "b", time: 1000, side: "blue" }),
    ];
    expect(markSim(notes).every((n) => !n.sim)).toBe(true);
  });

  it("没有双压时不产生新数组（保持引用稳定）", () => {
    const notes = [note({ id: "a", time: 1000 }), note({ id: "b", time: 2000 })];
    expect(markSim(notes)).toBe(notes);
  });
});

function rbNote(over: Partial<RbNote>): RbNote {
  return {
    index: 0,
    startTime: 0,
    flyTime: 2400,
    hitTime: 2400,
    number: 0,
    fromNote: 0xffff,
    reflect: [],
    sameTimeReflects: 0,
    color: 0,
    isTop: 0,
    type: 0,
    longTime: 0,
    position: 0,
    voFlag: 0,
    flags: 0x14,
    ...over,
  };
}

function chart(notes: RbNote[]): RbChart {
  return { version: 13, bpm: 150, endTime: 60000, notes, bpms: [], slides: [] };
}

describe("chartChains", () => {
  it("沿 next 串成组，last=0xffff 视为链头", () => {
    const notes = [
      rbNote({ number: 0, chain: { last: 0xffff, next: 1, seg: 2, time: 400 } }),
      rbNote({ number: 1, chain: { last: 0, next: 2, seg: 2, time: 400 } }),
      rbNote({ number: 2, chain: { last: 1, next: 0xffff, seg: 2, time: 0 } }),
      rbNote({ number: 3 }),
    ];
    expect(chartChains(chart(notes))).toEqual([["n0", "n1", "n2"]]);
  });

  it("两条独立的链都识别", () => {
    const notes = [
      rbNote({ number: 0, chain: { last: 0xffff, next: 1, seg: 2, time: 400 } }),
      rbNote({ number: 1, chain: { last: 0, next: 0xffff, seg: 2, time: 0 } }),
      rbNote({ number: 2, chain: { last: 0xffff, next: 3, seg: 2, time: 400 } }),
      rbNote({ number: 3, chain: { last: 2, next: 0xffff, seg: 2, time: 0 } }),
    ];
    const groups = chartChains(chart(notes));
    expect(groups).toHaveLength(2);
    expect(groups[0]).toEqual(["n0", "n1"]);
    expect(groups[1]).toEqual(["n2", "n3"]);
  });

  it("没有 chain 块时返回空", () => {
    expect(chartChains(chart([rbNote({}), rbNote({ number: 1 })]))).toEqual([]);
  });
});

describe("chartToNotes", () => {
  it("映射侧、上排、长按、随机", () => {
    const c = chart([
      rbNote({ number: 0, color: 1, isTop: 1, position: 2, hitTime: 500 }),
      rbNote({ number: 1, color: 0, type: 1, longTime: 800, position: 3, hitTime: 1000 }),
      rbNote({ number: 2, color: 0, position: 0xffff, hitTime: 1500 }),
    ]);
    const out = chartToNotes(c, 1);
    expect(out[0]).toMatchObject({ side: "blue", top: true, lane: 2, time: 500 });
    expect(out[1]).toMatchObject({ side: "red", kind: "long", longTime: 800, lane: 3 });
    expect(out[2].random).toBe(true);
  });

  it("随机音符会分到不同轨道，不会全挤在 0", () => {
    const notes: RbNote[] = [];
    for (let i = 0; i < 40; i++) {
      notes.push(rbNote({ number: i, position: 0xffff, hitTime: 1000 + i * 300 }));
    }
    const out = chartToNotes(chart(notes), 7);
    const lanes = new Set(out.map((n) => n.lane));
    expect(lanes.size).toBeGreaterThan(3);
  });
});
