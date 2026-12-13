import { describe, expect, it } from "vitest";
import { hasError, validateChart } from "./validate";
import type { ChartData } from "../project";
import type { MNote } from "../project";

function chart(over: Partial<ChartData> = {}): ChartData {
  return {
    notes: [],
    chains: [],
    bpmEvents: [{ time: 0, bpm: 150 }],
    links: [],
    version: 14,
    flyTime: 2400,
    ...over,
  };
}

function note(over: Partial<MNote>): MNote {
  return { id: "a", side: "red", lane: 0, time: 1000, kind: "note", ...over } as MNote;
}

describe("validateChart", () => {
  it("干净谱面没有 error", () => {
    const issues = validateChart(
      chart({
        notes: [note({ id: "a", time: 1000 }), note({ id: "b", time: 2000, lane: 3, side: "blue" })],
        links: [{ from: "a", to: "b" }],
      }),
    );
    expect(hasError(issues)).toBe(false);
    expect(issues).toHaveLength(0);
  });

  it("音符 id 重复 / 时间为负 → error", () => {
    const issues = validateChart(chart({ notes: [note({ id: "a" }), note({ id: "a" })] }));
    expect(issues.some((i) => i.level === "error" && i.text.includes("重复"))).toBe(true);

    const neg = validateChart(chart({ notes: [note({ time: -5 })] }));
    expect(hasError(neg)).toBe(true);
  });

  it("长按长度为 0 → warn，超长 → warn", () => {
    const zero = validateChart(chart({ notes: [note({ kind: "long", longTime: 0 })] }));
    expect(zero.some((i) => i.level === "warn" && i.text.includes("长度为 0"))).toBe(true);
    const long = validateChart(chart({ notes: [note({ kind: "long", longTime: 40000 })] }));
    expect(long.some((i) => i.level === "warn" && i.text.includes("30 秒"))).toBe(true);
  });

  it("slide 节点时间不递增 / 轨道越界 → error", () => {
    const bad = validateChart(
      chart({
        notes: [
          note({
            kind: "slide",
            slidePath: [
              { lane: 0, time: 1000 },
              { lane: 2, time: 900 },
            ],
          }),
        ],
      }),
    );
    expect(hasError(bad)).toBe(true);

    const oob = validateChart(
      chart({
        notes: [
          note({
            kind: "slide",
            slidePath: [
              { lane: 0, time: 1000 },
              { lane: 9, time: 1200 },
            ],
          }),
        ],
      }),
    );
    expect(oob.some((i) => i.text.includes("轨道越界"))).toBe(true);
  });

  it("反射连线指向不存在的音符 → error，自连 → warn", () => {
    const missing = validateChart(chart({ notes: [note({ id: "a" })], links: [{ from: "a", to: "zz" }] }));
    expect(hasError(missing)).toBe(true);

    const self = validateChart(chart({ notes: [note({ id: "a" })], links: [{ from: "a", to: "a" }] }));
    expect(self.some((i) => i.level === "warn" && i.text.includes("自连"))).toBe(true);
  });

  it("BPM 非法 / 没有 BPM → error", () => {
    expect(hasError(validateChart(chart({ bpmEvents: [{ time: 0, bpm: 0 }] })))).toBe(true);
    expect(hasError(validateChart(chart({ bpmEvents: [] })))).toBe(true);
  });

  it("chain 引用不存在的音符 → error", () => {
    expect(hasError(validateChart(chart({ notes: [note({ id: "a" })], chains: [["a", "zz"]] })))).toBe(
      true,
    );
  });

  it("同一音符在多条 chain 里 → error", () => {
    const c = chart({
      notes: [note({ id: "a" }), note({ id: "b" }), note({ id: "c" })],
      chains: [
        ["a", "b"],
        ["b", "c"],
      ],
    });
    const issues = validateChart(c);
    expect(issues.some((i) => i.level === "error" && i.text.includes("同时在多条 chain"))).toBe(true);
  });

  it("chain 里的非随机音符跨轨 → error；随机音符跨轨不算", () => {
    const fixed = validateChart(
      chart({
        notes: [note({ id: "a", lane: 0 }), note({ id: "b", lane: 4 })],
        chains: [["a", "b"]],
      }),
    );
    expect(fixed.some((i) => i.level === "error" && i.text.includes("同一条轨道"))).toBe(true);

    const random = validateChart(
      chart({
        notes: [note({ id: "a", lane: 0, random: true }), note({ id: "b", lane: 4, random: true })],
        chains: [["a", "b"]],
      }),
    );
    expect(random.some((i) => i.text.includes("同一条轨道"))).toBe(false);
  });

  it("反射同侧 → warn", () => {
    const issues = validateChart(
      chart({ notes: [note({ id: "a" }), note({ id: "b" })], links: [{ from: "a", to: "b" }] }),
    );
    expect(issues.some((i) => i.level === "warn" && i.text.includes("跨侧"))).toBe(true);
  });

  it("上排随机 / 上排 VO → warn", () => {
    const issues = validateChart(
      chart({ notes: [note({ id: "a", top: true, random: true, vo: true })] }),
    );
    expect(issues.some((i) => i.text.includes("随机轨道"))).toBe(true);
    expect(issues.some((i) => i.text.includes("斜向入场"))).toBe(true);
  });

  it("长按与同轨音符重叠 → warn", () => {
    const issues = validateChart(
      chart({
        notes: [
          note({ id: "a", kind: "long", time: 1000, longTime: 1000 }),
          note({ id: "b", time: 1500, lane: 0 }),
        ],
      }),
    );
    expect(issues.some((i) => i.text.includes("重叠"))).toBe(true);
  });
});
