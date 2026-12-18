import { describe, expect, it } from "vitest";
import {
  bpmEventsFromChart,
  bpmRangeFromCharts,
  upsertBpm,
  removeBpmAt,
  moveBpmWithNotes,
  nearestBpm,
  setBpmTimeAt,
} from "./bpmEdit";
import { emptyChart, type BpmEvent, type ChartData, type MNote } from "./project";

const base: BpmEvent[] = [
  { time: 0, bpm: 150 },
  { time: 1000, bpm: 180 },
  { time: 2000, bpm: 120 },
];

describe("upsertBpm", () => {
  it("新增事件并保持时间排序", () => {
    const out = upsertBpm(base, 1500, 200);
    expect(out.map((e) => e.time)).toEqual([0, 1000, 1500, 2000]);
    expect(out[2].bpm).toBe(200);
  });

  it("同一时间点（±1ms）覆盖而不是重复", () => {
    const out = upsertBpm(base, 1000.4, 90);
    expect(out).toHaveLength(3);
    expect(out.find((e) => Math.abs(e.time - 1000) <= 1)?.bpm).toBe(90);
  });

  it("BPM 保留三位小数", () => {
    expect(upsertBpm([], 100, 123.456789)[0].bpm).toBe(123.457);
  });
});

describe("removeBpmAt", () => {
  it("删除指定事件", () => {
    const out = removeBpmAt(base, 1000);
    expect(out.map((e) => e.time)).toEqual([0, 2000]);
  });

  it("删除 time=0 的初始段也允许（导出时校验至少一条）", () => {
    const out = removeBpmAt(base, 0);
    expect(out.map((e) => e.time)).toEqual([1000, 2000]);
  });

  it("可以删到一条不剩", () => {
    expect(removeBpmAt([{ time: 0, bpm: 150 }], 0)).toEqual([]);
  });

  it("容差内的都算同一点", () => {
    expect(removeBpmAt(base, 1000.6).map((e) => e.time)).toEqual([0, 2000]);
  });
});

describe("setBpmTimeAt", () => {
  it("改中间事件的时间", () => {
    const out = setBpmTimeAt(base, 1, 1500);
    expect(out.map((e) => e.time)).toEqual([0, 1500, 2000]);
  });

  it("不越过相邻事件（至少留 1ms）", () => {
    expect(setBpmTimeAt(base, 1, 5000).map((e) => e.time)).toEqual([0, 1999, 2000]);
    expect(setBpmTimeAt(base, 1, -50).map((e) => e.time)).toEqual([0, 1, 2000]);
  });

  it("第一条线不会拖成负数", () => {
    expect(setBpmTimeAt(base, 0, -100)[0].time).toBe(0);
    expect(setBpmTimeAt(base, 0, 500)[0].time).toBe(500);
  });

  it("index 非法时原样返回", () => {
    expect(setBpmTimeAt(base, 9, 100)).toBe(base);
  });
});

describe("moveBpmWithNotes", () => {
  const notes: MNote[] = [
    { id: "prev", side: "red", lane: 0, time: 500, kind: "note" },
    {
      id: "slide",
      side: "red",
      lane: 1,
      time: 1200,
      kind: "slide",
      slidePath: [
        { lane: 1, time: 1200 },
        { lane: 2, time: 1500 },
      ],
      slideTo: { lane: 2, time: 1500 },
    },
    { id: "long", side: "blue", lane: 3, time: 1900, kind: "long", longTime: 400 },
    { id: "next", side: "blue", lane: 4, time: 2000, kind: "note" },
    { id: "later", side: "blue", lane: 5, time: 2500, kind: "note" },
  ];

  it("只平移当前 BPM 段内的 note，slide 路径一起平移", () => {
    const out = moveBpmWithNotes(notes, base, 1, 900);
    expect(out.bpmEvents.map((e) => e.time)).toEqual([0, 900, 2000]);
    expect(out.notes.map((n) => n.time)).toEqual([500, 1100, 1800, 2000, 2500]);
    expect(out.notes[1].slidePath?.map((p) => p.time)).toEqual([1100, 1400]);
    expect(out.notes[1].slideTo?.time).toBe(1400);
    // 不在段内的对象不新建
    expect(out.notes[0]).toBe(notes[0]);
    expect(out.notes[3]).toBe(notes[3]);
  });

  it("第一条 BPM 线移动时，下一 BPM 线之前的 note 跟着一起移动", () => {
    const events = [
      { time: 0, bpm: 120 },
      { time: 2000, bpm: 180 },
    ];
    const simple: MNote[] = [
      { id: "a", side: "red", lane: 0, time: 500, kind: "note" },
      { id: "b", side: "red", lane: 1, time: 1999, kind: "note" },
      { id: "c", side: "red", lane: 2, time: 2000, kind: "note" },
    ];
    const out = moveBpmWithNotes(simple, events, 0, 300);
    expect(out.bpmEvents[0].time).toBe(300);
    expect(out.notes.map((n) => n.time)).toEqual([800, 2299, 2000]);
  });

  it("时间不变或 index 非法时保持原样", () => {
    const same = moveBpmWithNotes(notes, base, 1, 1000);
    expect(same.bpmEvents.map((e) => e.time)).toEqual([0, 1000, 2000]);
    expect(same.notes).toBe(notes);
    const bad = moveBpmWithNotes(notes, base, 9, 900);
    expect(bad.notes).toBe(notes);
  });
});

describe("nearestBpm", () => {
  it("在容差内返回最近的事件", () => {
    expect(nearestBpm(base, 1050, 100)?.time).toBe(1000);
    expect(nearestBpm(base, 1150, 100)).toBeNull();
  });
});

describe("bpmEventsFromChart", () => {
  it("普通谱面：补一条 time=0 的初始事件", () => {
    const out = bpmEventsFromChart(150, [{ time: 1000, bpm: 180 }]);
    expect(out).toEqual([
      { time: 0, bpm: 150 },
      { time: 1000, bpm: 180 },
    ]);
  });

  it("第一条事件和 header 同 BPM 时保留它的时间（拖动对齐后的原点）", () => {
    const out = bpmEventsFromChart(150, [{ time: 500, bpm: 150 }]);
    expect(out).toEqual([{ time: 500, bpm: 150 }]);
  });

  it("第一条事件 BPM 不同时仍补 time=0", () => {
    const out = bpmEventsFromChart(150, [{ time: 500, bpm: 180 }]);
    expect(out.map((e) => e.time)).toEqual([0, 500]);
  });

  it("header 非法时退回 150", () => {
    expect(bpmEventsFromChart(0, [])).toEqual([{ time: 0, bpm: 150 }]);
  });
});

describe("bpmRangeFromCharts", () => {
  const chart = (bpms: number[], hasNotes = true): ChartData => {
    const c = emptyChart();
    c.bpmEvents = bpms.map((bpm, i) => ({ time: i * 1000, bpm }));
    if (hasNotes) c.notes = [{ id: "n", side: "red", lane: 0, time: 0, kind: "note" }];
    return c;
  };

  it("取有音符难度的最小 / 最大 BPM，忽略空难度默认值", () => {
    const range = bpmRangeFromCharts({
      Basic: chart([120, 160]),
      Medium: chart([180]),
      Hard: chart([150], false),
    });
    expect(range).toEqual({ min: 120, max: 180 });
  });

  it("全部难度都没有音符时退回全部 BPM 事件", () => {
    const range = bpmRangeFromCharts({
      Basic: chart([140], false),
      Medium: chart([200], false),
      Hard: chart([150], false),
    });
    expect(range).toEqual({ min: 140, max: 200 });
  });
});
