import { describe, expect, it } from "vitest";
import { markSim, chartChains, chartToNotes } from "./toEditor";
import { encodeRbff } from "./rbffEncode";
import { parseRbff } from "./rbff";
import type { ChartData } from "../project";
import type { RbChart, RbNote } from "./rbff";
import type { MNote } from "../project";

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

  it("slide 的头和同侧同帧的音符也算双压", () => {
    const notes = [
      note({ id: "s", kind: "slide", time: 1000 }),
      note({ id: "n", time: 1000 }),
    ];
    expect(markSim(notes).map((n) => n.sim)).toEqual([true, true]);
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

describe("v11 轨道规则", () => {
  it("v11 主轨不存轨道（position 恒 0）→ 全部按随机分配，不能都落在 0 轨", () => {
    const notes: RbNote[] = [];
    for (let i = 0; i < 60; i++) {
      notes.push(rbNote({ number: i, position: 0, flags: 0x14, hitTime: 1000 + i * 400 }));
    }
    const c: RbChart = { version: 11, bpm: 150, endTime: 60000, notes, bpms: [], slides: [] };
    const out = chartToNotes(c, 3);
    const lanes = new Set(out.map((n) => n.lane));
    expect(lanes.size).toBeGreaterThanOrEqual(5);
  });

  it("v11 上排音符保留自己的 position", () => {
    const notes = [
      rbNote({ number: 0, isTop: 1, position: 2, hitTime: 2000 }),
      rbNote({ number: 1, isTop: 1, position: 0, hitTime: 3000 }),
    ];
    const c: RbChart = { version: 11, bpm: 150, endTime: 60000, notes, bpms: [], slides: [] };
    const out = chartToNotes(c, 1);
    expect(out.map((n) => n.lane)).toEqual([2, 0]);
    expect(out.every((n) => !n.random)).toBe(true);
  });

  it("v13 用 position=0xFFFF 标随机，且不会因为 0x10 位误判", () => {
    const notes = [
      rbNote({ number: 0, position: 3, flags: 0x34, hitTime: 1000 }),
      rbNote({ number: 1, position: 0xffff, hitTime: 2000 }),
    ];
    const out = chartToNotes(chart(notes), 1);
    expect(out[0].random).toBe(false);
    expect(out[0].lane).toBe(3);
    expect(out[1].random).toBe(true);
  });
});

describe("slide 路径时间", () => {
  it("段表时间相对 spawn，路径整体平移到 hit 之后", () => {
    const note = rbNote({ number: 0, type: 2, position: 3, startTime: 1000, flyTime: 2000, hitTime: 3000 });
    const c: RbChart = {
      version: 14,
      bpm: 160,
      endTime: 60000,
      notes: [note],
      bpms: [],
      slides: [
        { number: 0, seg: 0, lane: 5, time: 1187, fly: 0 },
        { number: 0, seg: 1, lane: 2, time: 1375, fly: 0 },
        { number: 0, seg: 2, lane: 4, time: 1562, fly: 0 },
      ],
    } as unknown as RbChart;
    const out = chartToNotes(c, 1);
    const s0 = out[0];
    expect(s0.kind).toBe("slide");
    expect(s0.time).toBe(3000); // 头仍在 hit
    expect(s0.slidePath!.map((p) => p.time)).toEqual([3000, 3187, 3375, 3562]);
    expect(s0.slidePath!.map((p) => p.lane)).toEqual([3, 5, 2, 4]);
    expect(s0.slidePath!.every((p) => p.time >= s0.time)).toBe(true); // 路径只在音符前方
  });
});

describe("编码 → 解析 → 编辑器 往返", () => {
  function chartOf(notes: MNote[]): ChartData {
    return {
      notes,
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
  }

  it("没有随机音符的谱面，往返后仍然是固定轨道（不会全变随机）", () => {
    const source = chartOf([
      note({ id: "a", lane: 1, time: 1000 }),
      note({ id: "b", lane: 4, time: 2000, side: "blue" }),
      note({ id: "c", lane: 2, time: 3000 }),
    ]);
    const back = chartToNotes(parseRbff(encodeRbff(source, { endTime: 8000 })), 1);
    expect(back.map((n) => n.random)).toEqual([false, false, false]);
    expect(back.map((n) => n.lane)).toEqual([1, 4, 2]);
  });

  it("每个音符自己的 flyTime 会被保留", () => {
    const source = chartOf([
      note({ id: "a", lane: 1, time: 3000, fly: 1800 }),
      note({ id: "b", lane: 4, time: 5000, side: "blue", fly: 3000 }),
    ]);
    const back = chartToNotes(parseRbff(encodeRbff(source, { endTime: 9000 })), 1);
    expect(back.map((n) => n.fly)).toEqual([1800, 3000]);
  });

  it("sameTimeReflects 与 flags 的额外位会保留", () => {
    const source = chartOf([
      note({ id: "a", lane: 1, time: 1000, raw: { sameTimeReflects: 3, extraFlags: 0x42 } }),
    ]);
    const back = chartToNotes(parseRbff(encodeRbff(source, { endTime: 4000 })), 1);
    expect(back[0].raw).toEqual({ sameTimeReflects: 3, extraFlags: 0x42 });
  });
});
