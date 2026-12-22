import { describe, expect, it } from "vitest";
import {
  applyPlacementToNote,
  beatsToFraction,
  formatNum,
  fractionToBeats,
  fractionToMs,
  msPerBeat,
  msToBeats,
  mirrorNote,
  normalizePlacement,
  patchPlacement,
  randomEnabled,
  speedDragSteps,
  speedLabel,
  speedNumAfterDrag,
  speedOfNote,
  type Placement,
} from "./placement";

const base: Placement = { num: 5, den: 4, vo: false, random: false };
const events = [{ time: 0, bpm: 150 }];

describe("normalizePlacement", () => {
  it("直着下落（voFlag 0）不能随机", () => {
    expect(normalizePlacement({ ...base, random: true })).toEqual({ ...base, vo: true, random: true });
  });

  it("已经合法时原样返回", () => {
    expect(normalizePlacement(base)).toBe(base);
    const normal: Placement = { num: 5, den: 8, vo: true, random: true };
    expect(normalizePlacement(normal)).toBe(normal);
  });
});

describe("patchPlacement", () => {
  it("勾选随机 → 自动切到普通入场（voFlag 2）", () => {
    expect(patchPlacement(base, { random: true })).toEqual({ ...base, vo: true, random: true });
  });

  it("勾选直着下落 → 自动取消随机", () => {
    const random: Placement = { num: 5, den: 4, vo: true, random: true };
    expect(patchPlacement(random, { vo: false })).toEqual({ ...random, vo: false, random: false });
  });

  it("只改分音（换单位）时分子按比例换算，实际拍数不变", () => {
    expect(patchPlacement({ ...base, vo: false }, { den: 8 })).toEqual({ ...base, num: 10, den: 8 });
    expect(patchPlacement({ ...base, vo: false }, { den: 3 })).toEqual({
      ...base,
      num: 3.75,
      den: 3,
    });
  });

  it("同时给分子和分母时不做换算", () => {
    expect(patchPlacement({ ...base, vo: false }, { num: 5, den: 8 })).toEqual({
      ...base,
      num: 5,
      den: 8,
    });
  });
});

describe("applyPlacementToNote", () => {
  it("随机音符强制为 voFlag 2", () => {
    expect(applyPlacementToNote({ vo: false, random: false }, { random: true })).toEqual({
      vo: true,
      random: true,
    });
  });

  it("改成直着下落时清掉随机", () => {
    expect(applyPlacementToNote({ vo: true, random: true }, { vo: false })).toEqual({
      vo: false,
      random: false,
    });
  });

  it("没有相关字段时返回原对象", () => {
    const note = { vo: false, random: false, lane: 3 };
    expect(applyPlacementToNote(note, { num: 6 })).toBe(note);
  });

  it("上排音符不能随机：勾随机后仍保持固定轨", () => {
    expect(
      applyPlacementToNote({ vo: false, random: false, top: true }, { random: true }),
    ).toEqual({ vo: false, random: false, top: true });
  });
});

describe("randomEnabled（放置时判断新音符是否随机）", () => {
  it("只有普通入场（voFlag 2）且非上排才能随机", () => {
    expect(randomEnabled({ random: true, vo: true }, false)).toBe(true);
    expect(randomEnabled({ random: true, vo: false }, false)).toBe(false);
    expect(randomEnabled({ random: true, vo: true }, true)).toBe(false);
    expect(randomEnabled({ random: false, vo: true }, false)).toBe(false);
  });
});

describe("mirrorNote", () => {
  it("复制到另一侧，位置 / 时间 / 属性不变，只换 id 和 side", () => {
    const baseNote = {
      id: "a",
      side: "red" as const,
      lane: 2,
      top: true,
      time: 1234,
      kind: "long" as const,
      longTime: 300,
      fly: 2500,
      random: false,
      vo: false,
    };
    const mirrored = mirrorNote(baseNote, "b");
    expect(mirrored).toEqual({ ...baseNote, id: "b", side: "blue" });
    expect(mirrored).not.toBe(baseNote);
  });
});

describe("n/d 分数与拍数", () => {
  it("5/4 = 5 个四分音符 = 5 拍；5/8 = 2.5 拍", () => {
    expect(fractionToBeats(5, 4)).toBe(5);
    expect(fractionToBeats(5, 8)).toBe(2.5);
    expect(fractionToBeats(21, 16)).toBe(5.25);
  });

  it("150 BPM 时 5/4 = 2000ms，5/8 = 1000ms", () => {
    expect(msPerBeat(150)).toBe(400);
    expect(fractionToMs(5, 4, 150)).toBe(2000);
    expect(fractionToMs(5, 8, 150)).toBe(1000);
  });

  it("拍数也能换回分数（给导入音符显示）", () => {
    expect(beatsToFraction(5)).toEqual({ num: 5, den: 4 });
    expect(beatsToFraction(5.5)).toEqual({ num: 11, den: 8 });
    expect(beatsToFraction(5.25)).toEqual({ num: 21, den: 16 });
    expect(beatsToFraction(4.75)).toEqual({ num: 19, den: 16 });
  });

  it("给了分母就沿用（5 拍写成 8 分音符 = 10/8）", () => {
    expect(beatsToFraction(5, 8)).toEqual({ num: 10, den: 8 });
  });

  it("毫秒 → 拍数", () => {
    expect(msToBeats(2000, 150)).toBe(5);
    expect(msToBeats(125, 120)).toBe(0.25);
  });

  it("非法 BPM 退回 150", () => {
    expect(msPerBeat(0)).toBe(400);
  });
});

describe("speedOfNote / speedLabel", () => {
  it("2000ms @150BPM = 5 拍；按分音换算出当前分母下的分子", () => {
    const s = speedOfNote({ time: 1000, fly: 2000 }, events, 2400, 4);
    expect(s).toMatchObject({ num: 5, den: 4, beats: 5, ms: 2000 });
    expect(speedLabel(s)).toBe("5");
    expect(speedOfNote({ time: 1000, fly: 2000 }, events, 2400, 8)).toMatchObject({
      num: 10,
      den: 8,
    });
    expect(speedOfNote({ time: 1000, fly: 2000 }, events, 2400, 16)).toMatchObject({
      num: 20,
      den: 16,
    });
  });

  it("BPM 取 hit 时刻生效的值", () => {
    const evs = [
      { time: 0, bpm: 150 },
      { time: 500, bpm: 120 },
    ];
    const s = speedOfNote({ time: 1000, fly: 2500 }, evs);
    expect(s.num).toBe(5);
    expect(s.den).toBe(4);
  });

  it("没有 fly 时用 fallback", () => {
    expect(speedOfNote({ time: 0 }, events, 2400).ms).toBe(2400);
  });

  it("formatNum 整数不带小数", () => {
    expect(formatNum(5)).toBe("5");
    expect(formatNum(5.25)).toBe("5.25");
  });
});

describe("下落速度拖动", () => {
  it("每 40px 一档，向右 / 向上为正，向左 / 向下为负", () => {
    expect(speedDragSteps(40, 0)).toBe(1);
    expect(speedDragSteps(0, -40)).toBe(1);
    expect(speedDragSteps(80, -80)).toBe(4);
    expect(speedDragSteps(-40, 0)).toBe(-1);
    expect(speedDragSteps(0, 40)).toBe(-1);
    expect(speedDragSteps(20, 0)).toBe(0);
  });

  it("每档改 0.5 个绿字数值，且不会降到 0.5 以下", () => {
    expect(speedNumAfterDrag(5, 40, 0)).toBe(5.5);
    expect(speedNumAfterDrag(5, 0, -40)).toBe(5.5);
    expect(speedNumAfterDrag(5, -40, 0)).toBe(4.5);
    expect(speedNumAfterDrag(5, 0, 40)).toBe(4.5);
    expect(speedNumAfterDrag(5, 80, -80)).toBe(7);
    expect(speedNumAfterDrag(5, 20, 0)).toBe(5);
    expect(speedNumAfterDrag(0.5, 0, 40)).toBe(0.5);
  });
});
