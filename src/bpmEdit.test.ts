import { describe, expect, it } from "vitest";
import { bpmEventsFromChart, upsertBpm, removeBpmAt, nearestBpm, setBpmTimeAt } from "./bpmEdit";
import type { BpmEvent } from "./project";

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
