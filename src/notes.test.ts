import { describe, expect, it } from "vitest";
import { noteVisible } from "./notes";
import type { MNote } from "./project";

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

const range = { from: 10000, to: 14000 };

describe("noteVisible", () => {
  it("普通音符只看时间点", () => {
    expect(noteVisible(note({ time: 12000 }), range)).toBe(true);
    expect(noteVisible(note({ time: 9000 }), range)).toBe(false);
    expect(noteVisible(note({ time: 15000 }), range)).toBe(false);
  });

  it("超长 hold 的尾巴在窗口内时要保留（头在窗口下方）", () => {
    // 头 6000，长 6000 → 覆盖 6000..12000，和 10000..14000 有交集
    const long = note({ time: 6000, kind: "long", longTime: 6000 });
    expect(noteVisible(long, range)).toBe(true);
  });

  it("超长 hold 的头在窗口上方时也要保留", () => {
    const long = note({ time: 13000, kind: "long", longTime: 20000 });
    expect(noteVisible(long, range)).toBe(true);
  });

  it("整段都在窗口外的 hold 才裁掉", () => {
    expect(noteVisible(note({ time: 1000, kind: "long", longTime: 2000 }), range)).toBe(false);
    expect(noteVisible(note({ time: 20000, kind: "long", longTime: 2000 }), range)).toBe(false);
  });

  it("hold 刚好贴着窗口边界也算可见", () => {
    expect(noteVisible(note({ time: 9000, kind: "long", longTime: 1000 }), range)).toBe(true);
    expect(noteVisible(note({ time: 14000, kind: "long", longTime: 1000 }), range)).toBe(true);
  });

  it("多段 slide 的尾巴在窗口内时也要保留", () => {
    const slide = note({
      time: 5000,
      kind: "slide",
      slidePath: [
        { lane: 1, time: 5000 },
        { lane: 3, time: 12000 },
      ],
    });
    expect(noteVisible(slide, range)).toBe(true);
  });

  it("整条 slide 都在窗口外才裁掉", () => {
    const slide = note({
      time: 1000,
      kind: "slide",
      slidePath: [
        { lane: 1, time: 1000 },
        { lane: 3, time: 3000 },
      ],
    });
    expect(noteVisible(slide, range)).toBe(false);
  });
});
