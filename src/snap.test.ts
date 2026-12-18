import { describe, expect, it } from "vitest";
import { bpmAt, snapStepMs, snapTime, wheelScrollMs } from "./snap";

const events = [
  { time: 0, bpm: 120 },
  { time: 4000, bpm: 240 },
];

describe("bpmAt", () => {
  it("没有事件时回退 150", () => {
    expect(bpmAt([], 1000)).toBe(150);
  });

  it("按时间段取 BPM", () => {
    expect(bpmAt(events, 0)).toBe(120);
    expect(bpmAt(events, 3999)).toBe(120);
    expect(bpmAt(events, 4000)).toBe(240);
    expect(bpmAt(events, 9000)).toBe(240);
  });

  it("乱序事件也能正确处理", () => {
    expect(bpmAt([...events].reverse(), 5000)).toBe(240);
  });

  it("事件之前的时间用第一段", () => {
    expect(bpmAt(events, -500)).toBe(120);
  });
});

describe("snapStepMs / snapTime", () => {
  it("120BPM 1/16 = 125ms，240BPM 1/16 = 62.5ms", () => {
    expect(snapStepMs(events, 1000, 16)).toBeCloseTo(125, 6);
    expect(snapStepMs(events, 5000, 16)).toBeCloseTo(62.5, 6);
  });

  it("1/4 量化 = 一拍", () => {
    expect(snapStepMs(events, 0, 4)).toBeCloseTo(500, 6);
  });

  it("吸附到最近格点，跨 BPM 段各自用自己的步长", () => {
    expect(snapTime(events, 130, 16)).toBeCloseTo(125, 6);
    expect(snapTime(events, 160, 16)).toBeCloseTo(125, 6);
    // 240BPM 段：62.5ms 一格
    expect(snapTime(events, 4040, 16)).toBeCloseTo(4062.5, 6);
  });

  it("quant 非法时按 1/16 兜底", () => {
    expect(snapStepMs(events, 0, 0)).toBeCloseTo(125, 6);
  });

  it("第一段不是从 0 开始时，格点以第一个事件为原点", () => {
    const shifted = [
      { time: 500, bpm: 120 },
      { time: 4500, bpm: 240 },
    ];
    expect(snapTime(shifted, 620, 16)).toBeCloseTo(625, 6);
    expect(snapTime(shifted, 1180, 16)).toBeCloseTo(1125, 6);
  });

  it("变速后格点原点重置到新的 BPM 线", () => {
    const events2 = [
      { time: 0, bpm: 120 },
      { time: 3600, bpm: 180 },
    ];
    // 180 BPM 的一拍 = 333.333ms；3700ms 离新的 3600 起点更近，而不是旧的全局格点。
    expect(snapTime(events2, 3700, 4)).toBeCloseTo(3600, 6);
    expect(snapTime(events2, 4000, 4)).toBeCloseTo(3600 + 333.333333, 5);
  });
});

describe("wheelScrollMs", () => {
  it("每次滚轮固定移动当前量化的一格，方向由滚动方向决定", () => {
    expect(wheelScrollMs(events, 1000, 16, 120)).toBeCloseTo(-125, 6);
    expect(wheelScrollMs(events, 1000, 16, -120)).toBeCloseTo(125, 6);
    expect(wheelScrollMs(events, 1000, 16, 0)).toBe(0);
    expect(wheelScrollMs(events, 5000, 16, 1)).toBeCloseTo(-62.5, 6);
    expect(wheelScrollMs(events, 5000, 4, -1)).toBeCloseTo(250, 6);
  });
});
