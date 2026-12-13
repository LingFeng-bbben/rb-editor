import { describe, expect, it } from "vitest";
import { appendSlideNode, findSlideNode, removeSlideNode, slideNodes } from "./slideEdit";
import type { MNote } from "./project";

function slide(): MNote {
  return {
    id: "s0",
    side: "red",
    lane: 3,
    time: 1000,
    kind: "slide",
    slidePath: [
      { lane: 3, time: 1000 },
      { lane: 5, time: 1200 },
    ],
    slideTo: { lane: 5, time: 1200 },
  } as MNote;
}

describe("slide 节点编辑", () => {
  it("追加节点，时间不早于上一个点", () => {
    const a = appendSlideNode(slide(), 2, 1400);
    expect(a.slidePath!.map((p) => p.lane)).toEqual([3, 5, 2]);
    expect(a.slidePath!.map((p) => p.time)).toEqual([1000, 1200, 1400]);
    expect(a.slideTo).toEqual({ lane: 2, time: 1400 });

    const b = appendSlideNode(slide(), 0, 900); // 时间更早 → 被夹到上一个点之后
    expect(b.slidePath!.at(-1)!.time).toBeGreaterThan(1200);
  });

  it("没有路径时从头部开始", () => {
    const plain = { id: "x", side: "red", lane: 1, time: 500, kind: "slide" } as MNote;
    expect(slideNodes(plain)).toEqual([{ lane: 1, time: 500 }]);
    const out = appendSlideNode(plain, 4, 800);
    expect(out.slidePath).toEqual([
      { lane: 1, time: 500 },
      { lane: 4, time: 800 },
    ]);
  });

  it("删除中间节点后 slideTo 跟着更新", () => {
    const n = appendSlideNode(slide(), 2, 1400);
    const out = removeSlideNode(n, 1);
    expect(out.slidePath!.map((p) => p.lane)).toEqual([3, 2]);
    expect(out.slideTo).toEqual({ lane: 2, time: 1400 });
  });

  it("删到只剩头就退回普通音符", () => {
    const out = removeSlideNode(slide(), 1);
    expect(out.kind).toBe("note");
    expect(out.slidePath).toBeUndefined();
  });

  it("头节点不能删", () => {
    expect(removeSlideNode(slide(), 0)).toEqual(slide());
  });

  it("findSlideNode 只匹配同轨道且容差内", () => {
    const n = slide();
    expect(findSlideNode(n, 5, 1210, 40)).toBe(1);
    expect(findSlideNode(n, 3, 1210, 40)).toBe(-1);
    expect(findSlideNode(n, 5, 1400, 40)).toBe(-1);
  });
});
