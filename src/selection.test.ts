import { describe, expect, it } from "vitest";
import {
  addChain,
  duplicateChainNotes,
  toggleSelection,
  withoutIds,
  withoutIdsInGroups,
} from "./selection";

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

describe("addChain", () => {
  it("已经在别的链里的音符会从旧链摘掉", () => {
    const out = addChain([["a", "b"], ["c", "d"]], ["b", "c"]);
    // 旧链被摘到只剩一颗，按“chain 至少两颗”直接丢弃
    expect(out).toEqual([["b", "c"]]);
  });

  it("摘完还有两颗的旧链会保留", () => {
    expect(addChain([["a", "b", "c"], ["d", "e"], ["f", "g"]], ["d", "f"])).toEqual([
      ["a", "b", "c"],
      ["d", "f"],
    ]);
  });

  it("同一组重复加入不会产生重复链", () => {
    const once = addChain([], ["a", "b"]);
    expect(addChain(once, ["a", "b"])).toEqual([["a", "b"]]);
  });
});

describe("duplicateChainNotes", () => {
  it("找出同时属于多条链的音符", () => {
    expect(duplicateChainNotes([["a", "b"], ["b", "c"], ["d", "e"]])).toEqual(["b"]);
    expect(duplicateChainNotes([["a", "b"], ["c", "d"]])).toEqual([]);
  });
});
