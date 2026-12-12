import { describe, expect, it } from "vitest";
import { toggleSelection, withoutIds, withoutIdsInGroups } from "./selection";

describe("toggleSelection", () => {
  it("单击替换选中", () => {
    expect(toggleSelection([], "a", false)).toEqual(["a"]);
    expect(toggleSelection(["a"], "b", false)).toEqual(["b"]);
    expect(toggleSelection(["a", "b"], "b", false)).toEqual(["b"]);
  });

  it("点同一颗保持引用（避免无谓 re-render）", () => {
    const cur = ["a"];
    expect(toggleSelection(cur, "a", false)).toBe(cur);
  });

  it("shift 加选 / 取消", () => {
    expect(toggleSelection(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleSelection(["a", "b"], "a", true)).toEqual(["b"]);
  });
});

describe("withoutIds", () => {
  it("删除指定 id", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(withoutIds(items, ["a", "c"]).map((x) => x.id)).toEqual(["b"]);
  });

  it("空列表原样返回（保持引用）", () => {
    const items = [{ id: "a" }];
    expect(withoutIds(items, [])).toBe(items);
  });
});

describe("withoutIdsInGroups", () => {
  it("删完不足两粒的组直接移除", () => {
    expect(withoutIdsInGroups([["a", "b"], ["c", "d", "e"]], ["a"])).toEqual([["c", "d", "e"]]);
    expect(withoutIdsInGroups([["a", "b", "c"]], ["a", "c"])).toEqual([]);
  });
});
