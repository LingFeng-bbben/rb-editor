import { describe, expect, it } from "vitest";
import {
  applyPlacementToNote,
  beatsToMs,
  msPerBeat,
  msToBeats,
  normalizePlacement,
  patchPlacement,
  stepBeats,
  type Placement,
} from "./placement";

const base: Placement = { beats: 5, div: 1, vo: false, random: false };

describe("normalizePlacement", () => {
  it("直着下落（voFlag 0）不能随机", () => {
    expect(normalizePlacement({ ...base, random: true })).toEqual({ ...base, vo: true, random: true });
  });

  it("已经合法时原样返回", () => {
    expect(normalizePlacement(base)).toBe(base);
    const normal: Placement = { beats: 4, div: 2, vo: true, random: true };
    expect(normalizePlacement(normal)).toBe(normal);
  });
});

describe("patchPlacement", () => {
  it("勾选随机 → 自动切到普通入场（voFlag 2）", () => {
    expect(patchPlacement(base, { random: true })).toEqual({ ...base, vo: true, random: true });
  });

  it("勾选直着下落 → 自动取消随机", () => {
    const random: Placement = { beats: 5, div: 1, vo: true, random: true };
    expect(patchPlacement(random, { vo: false })).toEqual({ ...random, vo: false, random: false });
  });

  it("只改下落拍数不动入场/随机", () => {
    expect(patchPlacement({ ...base, vo: false }, { beats: 6 })).toEqual({ ...base, beats: 6 });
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
    expect(applyPlacementToNote(note, { beats: 6 })).toBe(note);
  });
});

describe("拍数 ↔ 毫秒", () => {
  it("150 BPM 时一拍 400ms，默认 5 拍 = 2000ms", () => {
    expect(msPerBeat(150)).toBe(400);
    expect(beatsToMs(5, 150)).toBe(2000);
  });

  it("120 BPM 时 5 拍 = 2500ms，分音 1/4 拍 = 125ms", () => {
    expect(beatsToMs(5, 120)).toBe(2500);
    expect(beatsToMs(0.25, 120)).toBe(125);
  });

  it("毫秒也能换回拍数（给选中音符显示）", () => {
    expect(msToBeats(2000, 150)).toBe(5);
    expect(msToBeats(125, 120)).toBe(0.25);
  });

  it("非法 BPM 退回 150", () => {
    expect(msPerBeat(0)).toBe(400);
  });
});

describe("stepBeats（按分音加减）", () => {
  it("分音 1/4 时每次 0.25 拍", () => {
    expect(stepBeats(5, 1, 4)).toBe(5.25);
    expect(stepBeats(5, -1, 4)).toBe(4.75);
  });

  it("分音 1/3 时每次 1/3 拍", () => {
    expect(stepBeats(5, 1, 3)).toBe(5.333);
  });

  it("不会低于最小值、也不会超过最大值", () => {
    expect(stepBeats(0.125, -1, 16)).toBe(0.125);
    expect(stepBeats(64, 1, 1)).toBe(64);
  });
});
