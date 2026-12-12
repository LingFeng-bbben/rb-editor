import { describe, expect, it } from "vitest";
import { buildGrid } from "./grid";

const base = {
  events: [{ time: 0, bpm: 120 }],
  quant: 16,
  zoom: 1,
  judgeY: 0,
  pxPerMs: 76 / 500,
  endTime: 20000,
};

describe("buildGrid 边界", () => {
  it("变速点只生成一条线（不会叠两条）", () => {
    const events = [
      { time: 0, bpm: 120 },
      { time: 4000, bpm: 240 },
    ];
    const { lines } = buildGrid({ ...base, events, from: 0, to: 8000 });
    const ys = lines.map((l) => Math.round(l.y * 1000));
    expect(new Set(ys).size).toBe(ys.length);
  });

  it("每个 BPM 段内线条间距恒定", () => {
    const events = [
      { time: 0, bpm: 120 },
      { time: 4000, bpm: 240 },
    ];
    const { lines } = buildGrid({ ...base, events, from: 0, to: 8000 });
    const groupOf = (y: number) => (y > -4000 * (76 / 500) ? 0 : 1);
    const groups: number[][] = [[], []];
    for (const l of lines) groups[groupOf(l.y)].push(l.y);
    for (const g of groups) {
      const gaps = g.slice(2).map((y, i) => Math.abs(y - g[i + 1]));
      const first = gaps[0];
      for (const gap of gaps) expect(gap).toBeCloseTo(first, 2);
    }
  });
});
