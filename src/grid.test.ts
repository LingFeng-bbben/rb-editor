import { describe, expect, it } from "vitest";
import { barAt, buildGrid } from "./grid";

const base = {
  events: [{ time: 0, bpm: 120 }],
  quant: 16,
  zoom: 1,
  judgeY: 0,
  pxPerMs: 76 / 500, // 120bpm → 一拍 500ms，76px/拍
  endTime: 20000,
};

describe("buildGrid", () => {
  it("恒定 BPM：1/16 细分间距正确、小节线每 4 拍一条", () => {
    const { lines, bars } = buildGrid({ ...base, from: 0, to: 4000 });
    // 120bpm，1 拍 500ms，1/16 线每 125ms 一条 → 0..4000ms 共 33 条左右
    const gaps = lines.slice(1).map((l, i) => Math.abs(l.y - lines[i].y));
    for (const g of gaps) expect(g).toBeCloseTo(125 * (76 / 500), 3);
    expect(bars.map((b) => b.num)).toEqual([1, 2, 3]);
    expect(bars[0].y).toBeCloseTo(0, 6);
    expect(bars[1].y).toBeCloseTo(-2000 * (76 / 500), 6);
  });

  it("变速：换段后密度改变，但每条线只出现在自己段内", () => {
    const events = [
      { time: 0, bpm: 120 },
      { time: 4000, bpm: 240 },
    ];
    const { lines } = buildGrid({ ...base, events, from: 0, to: 6000 });
    const before = lines.filter((l) => l.y > -4000 * (76 / 500));
    const after = lines.filter((l) => l.y <= -4000 * (76 / 500));
    expect(before.length).toBeGreaterThan(0);
    expect(after.length).toBeGreaterThan(0);
    // 240bpm 下 1/16 只有原来的半长
    const gapBefore = Math.abs(before[1].y - before[0].y);
    const gapAfter = Math.abs(after[1].y - after[0].y);
    expect(gapAfter).toBeCloseTo(gapBefore / 2, 3);
  });

  it("小节号在变速时连续递增，不会重复或跳号", () => {
    const events = [
      { time: 0, bpm: 120 },
      { time: 3500, bpm: 180 },
      { time: 8000, bpm: 90 },
    ];
    const { bars } = buildGrid({ ...base, events, from: 0, to: 20000, endTime: 20000 });
    const nums = bars.map((b) => b.num);
    expect(new Set(nums).size).toBe(nums.length);
    for (let i = 1; i < nums.length; i++) expect(nums[i]).toBe(nums[i - 1] + 1);
  });

  it("BPM 变化点重置量化线，并成为新的小节线", () => {
    const events = [
      { time: 0, bpm: 120 },
      { time: 3500, bpm: 180 },
    ];
    const { lines, bars } = buildGrid({ ...base, events, from: 0, to: 6000 });
    const times = (xs: { y: number }[]) =>
      xs.map((x) => -x.y / (76 / 500)).sort((a, b) => a - b);
    const bpmLine = lines.find((l) => Math.abs(-l.y / (76 / 500) - 3500) < 1e-3);
    expect(bpmLine?.kind).toBe("bar");
    const after = times(lines).filter((t) => t >= 3500 - 1e-3);
    expect(after[0]).toBeCloseTo(3500, 6);
    expect(after[1] - after[0]).toBeCloseTo((60000 / 180) * (4 / 16), 6);
    const barTimes = times(bars);
    const atBpm = bars[barTimes.findIndex((t) => Math.abs(t - 3500) < 1e-3)];
    expect(atBpm.num).toBe(3);
    const nextBar = bars[barTimes.findIndex((t) => Math.abs(t - (3500 + (4 * 60000) / 180)) < 1e-3)];
    expect(nextBar.num).toBe(4);
  });

  it("窗口外不生成线", () => {
    const { lines } = buildGrid({ ...base, from: 10000, to: 12000 });
    for (const l of lines) {
      const t = -l.y / (76 / 500);
      expect(t).toBeGreaterThanOrEqual(10000 - 1);
      expect(t).toBeLessThanOrEqual(12000 + 1);
    }
  });

  it("缩放加倍时同一时刻的 y 也加倍", () => {
    const a = buildGrid({ ...base, from: 0, to: 4000 });
    const b = buildGrid({ ...base, from: 0, to: 4000, zoom: 2, pxPerMs: (76 * 2) / 500 });
    expect(b.lines[1].y).toBeCloseTo(a.lines[1].y * 2, 6);
  });

  it("量化跨度大时会跳线（stride），不会画出糊成一片的线", () => {
    const { lines } = buildGrid({
      ...base,
      quant: 128,
      zoom: 0.25,
      pxPerMs: (76 * 0.25) / 500,
      from: 0,
      to: 10000,
    });
    const gap = Math.abs(lines[1].y - lines[0].y);
    expect(gap).toBeGreaterThanOrEqual(5);
  });
});

describe("barAt", () => {
  it("恒定 BPM：4 拍一小节", () => {
    const ev = [{ time: 0, bpm: 120 }]; // 一拍 500ms
    expect(barAt(ev, 0)).toBe(1);
    expect(barAt(ev, 1999)).toBe(1);
    expect(barAt(ev, 2000)).toBe(2);
    expect(barAt(ev, 4000)).toBe(3);
  });

  it("BPM 变化后按新 BPM 重新起算拍子，小节号连续", () => {
    // 0..2000 是 120BPM（4 拍），之后 240BPM（一拍 250ms）
    const ev = [
      { time: 0, bpm: 120 },
      { time: 2000, bpm: 240 },
    ];
    expect(barAt(ev, 1999)).toBe(1);
    expect(barAt(ev, 2000)).toBe(2); // 正好 4 拍 → 第 2 小节
    expect(barAt(ev, 3000)).toBe(3); // 新段再走 4 拍
  });

  it("BPM 变化点不在小节边界时也作为新的小节起点", () => {
    const ev = [
      { time: 0, bpm: 120 },
      { time: 3500, bpm: 180 },
    ];
    expect(barAt(ev, 3499)).toBe(2);
    expect(barAt(ev, 3500)).toBe(3);
    expect(barAt(ev, 3500 + (4 * 60000) / 180 - 1)).toBe(3);
    expect(barAt(ev, 3500 + (4 * 60000) / 180)).toBe(4);
  });

  it("第一个 BPM 事件不在 0 时以它为原点", () => {
    const ev = [{ time: 1000, bpm: 120 }];
    expect(barAt(ev, 500)).toBe(1);
    expect(barAt(ev, 3000)).toBe(2);
  });
});
