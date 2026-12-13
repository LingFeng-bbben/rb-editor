import { describe, expect, it } from "vitest";
import { applyPlacementToNote, normalizePlacement, patchPlacement, type Placement } from "./placement";

const base: Placement = { fly: 2400, vo: false, random: false };

describe("normalizePlacement", () => {
  it("直着下落（voFlag 0）不能随机", () => {
    expect(normalizePlacement({ ...base, random: true })).toEqual({ ...base, vo: true, random: true });
  });

  it("已经合法时原样返回", () => {
    expect(normalizePlacement(base)).toBe(base);
    const normal: Placement = { fly: 1800, vo: true, random: true };
    expect(normalizePlacement(normal)).toBe(normal);
  });
});

describe("patchPlacement", () => {
  it("勾选随机 → 自动切到普通入场（voFlag 2）", () => {
    expect(patchPlacement(base, { random: true })).toEqual({ ...base, vo: true, random: true });
  });

  it("勾选直着下落 → 自动取消随机", () => {
    const random: Placement = { fly: 2400, vo: true, random: true };
    expect(patchPlacement(random, { vo: false })).toEqual({ ...random, vo: false, random: false });
  });

  it("只改飞行时间不动入场/随机", () => {
    expect(patchPlacement({ ...base, vo: false }, { fly: 3000 })).toEqual({ ...base, fly: 3000 });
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
    expect(applyPlacementToNote(note, { fly: 1800 })).toBe(note);
  });
});
