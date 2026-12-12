import { describe, expect, it } from "vitest";
import { migrateProject } from "./projFile";

describe("工程文件版本迁移", () => {
  it("空数据也能补成完整结构", () => {
    const p = migrateProject({});
    expect(p.version).toBe(1);
    expect(Object.keys(p.charts).sort()).toEqual(["Basic", "Hard", "Medium"]);
    expect(p.charts.Hard.bpmEvents).toEqual([{ time: 0, bpm: 150 }]);
    expect(p.charts.Hard.flyTime).toBe(2400);
    expect(p.meta.info).toEqual({});
  });

  it("旧版本缺字段时补默认值，不丢已有音符", () => {
    const p = migrateProject({
      charts: {
        Hard: { notes: [{ id: "n1", side: "red", lane: 0, time: 1000, kind: "note" }] },
      },
      audioName: "bgm.m4a",
    });
    expect(p.charts.Hard.notes).toHaveLength(1);
    expect(p.charts.Hard.links).toEqual([]);
    expect(p.charts.Hard.chains).toEqual([]);
    expect(p.charts.Hard.bpmEvents).toEqual([{ time: 0, bpm: 150 }]);
    expect(p.audioName).toBe("bgm.m4a");
  });

  it("已有数据原样保留", () => {
    const p = migrateProject({
      meta: { info: { id: 123, title: "T" } },
      charts: {
        Basic: {
          notes: [],
          chains: [["a", "b"]],
          bpmEvents: [{ time: 0, bpm: 180 }],
          links: [{ from: "a", to: "b" }],
          version: 13,
          flyTime: 3000,
        },
      },
    });
    expect(p.charts.Basic.version).toBe(13);
    expect(p.charts.Basic.flyTime).toBe(3000);
    expect(p.charts.Basic.links).toHaveLength(1);
    expect(p.meta.info.title).toBe("T");
  });
});
