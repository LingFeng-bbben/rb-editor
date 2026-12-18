import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { exportPackage } from "./exportRb";
import { decryptEntry } from "./blowfish";
import { K1 } from "./keys";
import { parseRbff } from "./rbff";
import { emptyChart, type ChartData, type Difficulty } from "../project";

const NOTE = { id: "a", side: "red" as const, lane: 2, time: 1000, kind: "note" as const };

describe("exportPackage", () => {
  async function build(
    charts: Record<Difficulty, ChartData>,
    raw: Record<string, Uint8Array> = { pre: new Uint8Array([1, 2]) },
    pre: Uint8Array | null = null,
  ) {
    const bytes = await exportPackage({
      raw,
      audio: new Uint8Array([9, 9, 9]),
      pre,
      meta: { info: { id: 100000101, title: "T" }, cover: null, coverUrl: null },
      charts,
      key: K1,
      durationMs: 60000,
    });
    return unzipSync(bytes);
  }

  it("重新生成 note_* / info，保留原始条目，缺少 bgm 时用音频补上", async () => {
    const charts = {} as Record<Difficulty, ChartData>;
    for (const d of ["Basic", "Medium", "Hard"] as Difficulty[]) charts[d] = emptyChart();
    charts.Hard.notes = [NOTE];

    const files = await build(charts);
    expect(Object.keys(files).sort()).toEqual(
      ["bgm", "info", "note_har", "pre"].sort(),
    );
    const parsed = parseRbff(decryptEntry(files.note_har, K1));
    expect(parsed.notes).toHaveLength(1);
    expect(parsed.notes[0].position).toBe(2);
    expect(parsed.endTime).toBeGreaterThanOrEqual(60000);
    const info = new TextDecoder().decode(decryptEntry(files.info, K1).subarray(3));
    expect(info).toContain("<key>ID</key>");
    expect(info).toContain("100000101");
  });

  it("info 的 BpmMin / BpmMax 由谱面 BPM 推导", async () => {
    const charts = {} as Record<Difficulty, ChartData>;
    for (const d of ["Basic", "Medium", "Hard"] as Difficulty[]) charts[d] = emptyChart();
    charts.Basic.notes = [NOTE];
    charts.Basic.bpmEvents = [
      { time: 0, bpm: 120 },
      { time: 1000, bpm: 200 },
    ];
    const files = await build(charts);
    const info = new TextDecoder().decode(decryptEntry(files.info, K1).subarray(3));
    expect(info).toContain("<key>BpmMin</key>\n\t<integer>120</integer>");
    expect(info).toContain("<key>BpmMax</key>\n\t<integer>200</integer>");
  });

  it("源包没有的难度、编辑器里也是空的，就不凭空加条目", async () => {
    const charts = {} as Record<Difficulty, ChartData>;
    for (const d of ["Basic", "Medium", "Hard"] as Difficulty[]) charts[d] = emptyChart();
    const files = await build(charts, {});
    expect(files.note_har).toBeUndefined();
    expect(files.bgm).toBeDefined();
  });

  it("已经有 bgm 原始条目时优先复用", async () => {
    const charts = {} as Record<Difficulty, ChartData>;
    for (const d of ["Basic", "Medium", "Hard"] as Difficulty[]) charts[d] = emptyChart();
    const files = await build(charts, { bgm: new Uint8Array([7, 7, 7]) });
    expect(files.bgm).toEqual(new Uint8Array([7, 7, 7]));
  });

  it("重新编码的 pre 优先于原包 pre", async () => {
    const charts = {} as Record<Difficulty, ChartData>;
    for (const d of ["Basic", "Medium", "Hard"] as Difficulty[]) charts[d] = emptyChart();
    const files = await build(charts, { pre: new Uint8Array([1, 2]) }, new Uint8Array([6, 6]));
    expect(decryptEntry(files.pre, K1)).toEqual(new Uint8Array([6, 6]));
  });
});
