import { describe, expect, it } from "vitest";
import { loadProjectFile, migrateProject, saveProjectFile } from "./projFile";
import { emptyChart, type ChartData, type Difficulty } from "../project";

describe("工程文件版本迁移", () => {
  it("空数据也能补成完整结构", () => {
    const p = migrateProject({});
    expect(p.version).toBe(3);
    expect(Object.keys(p.charts).sort()).toEqual(["Basic", "Hard", "Medium"]);
    expect(p.charts.Hard.bpmEvents).toEqual([{ time: 0, bpm: 150 }]);
    expect(p.charts.Hard.flyTime).toBe(2400);
    expect(p.meta.info).toEqual({});
    expect(p.keyName).toBe("K1");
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
      preview: { start: 12, end: 22 },
    });
    expect(p.charts.Basic.version).toBe(13);
    expect(p.charts.Basic.flyTime).toBe(3000);
    expect(p.charts.Basic.links).toHaveLength(1);
    expect(p.meta.info.title).toBe("T");
    expect(p.preview).toEqual({ start: 12, end: 22 });
  });

  it("旧工程没有预览数据时补 null，非法范围也丢弃", () => {
    expect(migrateProject({}).preview).toBeNull();
    expect(migrateProject({ preview: { start: 10, end: 5 } }).preview).toBeNull();
    expect(migrateProject({ preview: { start: -1, end: 5 } }).preview).toBeNull();
  });
});

describe("工程文件打包 / 读取", () => {
  it("谱面、封面、音频、原始条目都能带回来", () => {
    const charts = {} as Record<Difficulty, ChartData>;
    for (const d of ["Basic", "Medium", "Hard"] as Difficulty[]) charts[d] = emptyChart();
    charts.Hard.notes = [{ id: "n1", side: "red", lane: 2, time: 1000, kind: "note" }];

    const base = {
      pre: new Uint8Array([1, 2, 3]),
      title_b: new Uint8Array([4, 5]),
    };
    const bytes = saveProjectFile(
      { info: { id: 100000101, title: "T" }, cover: new Uint8Array([9, 9, 9]) },
      charts,
      new Uint8Array([7, 7]),
      "bgm.m4a",
      base,
      "K2",
      new Uint8Array([6, 6, 6]),
      { start: 3, end: 8 },
    );
    const out = loadProjectFile(bytes);
    expect(out.meta.info.id).toBe(100000101);
    expect(out.meta.cover).toEqual(new Uint8Array([9, 9, 9]));
    expect(out.audio).toEqual(new Uint8Array([7, 7]));
    expect(out.audioName).toBe("bgm.m4a");
    expect(out.keyName).toBe("K2");
    expect(out.pre).toEqual(new Uint8Array([6, 6, 6]));
    expect(out.preview).toEqual({ start: 3, end: 8 });
    expect(out.base.pre).toEqual(new Uint8Array([1, 2, 3]));
    expect(out.base.title_b).toEqual(new Uint8Array([4, 5]));
    expect(out.charts.Hard.notes[0].lane).toBe(2);
  });
});
