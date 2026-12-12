import { describe, expect, it } from "vitest";
import { upsertBpm, removeBpmAt, nearestBpm } from "./bpmEdit";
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

  it("不能删除 time=0 的初始段", () => {
    const out = removeBpmAt(base, 0);
    expect(out).toHaveLength(3);
  });

  it("容差内的都算同一点", () => {
    expect(removeBpmAt(base, 1000.6).map((e) => e.time)).toEqual([0, 2000]);
  });
});

describe("nearestBpm", () => {
  it("在容差内返回最近的事件", () => {
    expect(nearestBpm(base, 1050, 100)?.time).toBe(1000);
    expect(nearestBpm(base, 1150, 100)).toBeNull();
  });
});
