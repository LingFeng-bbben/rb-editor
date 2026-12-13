import { describe, expect, it } from "vitest";
import { encodeRbff } from "./rbffEncode";
import { parseRbff } from "./rbff";
import { buildInfoXml } from "./packageWrite";
import type { ChartData } from "../project";
import type { MNote } from "../project";

function note(over: Partial<MNote>): MNote {
  return {
    id: "n0",
    side: "red",
    lane: 0,
    time: 0,
    kind: "note",
    ...over,
  } as MNote;
}

describe("RBFF 编码 → 解析 往返", () => {
  it("音符 / 长按 / slide / 链 / 反射 / BPM 都能还原", () => {
    const notes: MNote[] = [
      note({ id: "a", side: "red", lane: 2, time: 1000 }),
      note({ id: "b", side: "blue", lane: 4, time: 1300, top: true }),
      note({ id: "c", side: "red", lane: 1, time: 2000, kind: "long", longTime: 900 }),
      note({
        id: "d",
        side: "blue",
        lane: 3,
        time: 3000,
        kind: "slide",
        slidePath: [
          { lane: 3, time: 3000 },
          { lane: 5, time: 3200 },
          { lane: 2, time: 3400 },
        ],
      }),
      note({ id: "e", side: "red", lane: 6, time: 4000, random: true }),
    ];
    const chart: ChartData = {
      notes,
      chains: [["a", "b"]],
      bpmEvents: [
        { time: 0, bpm: 160 },
        { time: 2500, bpm: 120 },
      ],
      links: [{ from: "c", to: "d" }],
      version: 14,
      flyTime: 2400,
    };

    const bytes = encodeRbff(chart, { endTime: 8000 });
    const back = parseRbff(bytes);

    expect(back.version).toBe(14);
    expect(back.bpm).toBeCloseTo(160, 3);
    expect(back.notes).toHaveLength(5);
    expect(back.bpms).toHaveLength(1);
    expect(back.bpms[0].time).toBe(2500);
    expect(back.bpms[0].bpm).toBeCloseTo(120, 3);

    const [a, b, c, d, e] = back.notes;
    expect(a.hitTime).toBe(1000);
    expect(a.color).toBe(0);
    expect(a.position).toBe(2);
    expect(b.isTop).toBe(1);
    expect(b.color).toBe(1);
    expect(c.type).toBe(1);
    expect(c.longTime).toBe(900);
    expect(d.type).toBe(2);
    expect(d.position).toBe(3);
    expect(e.position).toBe(0xffff);
    expect(e.voFlag).toBe(0);

    // 链
    expect(a.chain?.next).toBe(1);
    expect(b.chain?.last).toBe(0);
    // 反射
    expect(c.reflect).toEqual([3]);
    // slide 段表：两个节点（跳过头部），时间相对 spawn
    expect(back.slides).toHaveLength(2);
    expect(back.slides.map((s) => s.lane)).toEqual([5, 2]);
    expect(back.slides.map((s) => s.seg)).toEqual([0, 1]);
    expect(back.slides[0].time).toBe(3200 - 2400);
    expect(back.slides[0].number).toBe(3);
  });

  it("直落音符（vo）：voFlag=2，position 存轨道", () => {
    const chart: ChartData = {
      notes: [note({ id: "v", side: "red", lane: 5, time: 1000, vo: true })],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].voFlag).toBe(2);
    expect(back.notes[0].position).toBe(5); // 轨道，不是方向
  });

  it("普通音符：voFlag=0，position 就是轨道", () => {
    const chart: ChartData = {
      notes: [note({ id: "d", side: "blue", lane: 6, time: 1000, vo: false })],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].voFlag).toBe(0);
    expect(back.notes[0].position).toBe(6);
  });

  it("随机音符写 0xFFFF，固定音符写轨道号", () => {
    const chart: ChartData = {
      notes: [
        note({ id: "r", side: "red", lane: 0, time: 1000, random: true }),
        note({ id: "f", side: "blue", lane: 4, time: 2000 }),
      ],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].position).toBe(0xffff);
    expect(back.notes[1].position).toBe(4);
    expect(back.notes[0].voFlag).toBe(0);
  });
});

describe("info plist 生成", () => {
  it("日文/中文曲名按 UTF-8 编码，不丢字符", () => {
    const bytes = buildInfoXml({
      id: 999100066,
      title: "魔理沙test",
      titleHira: "まりさてすと",
      artist: "ARM(IOSYS)",
      levels: { basic: 5, medium: 9, hard: 11 },
      bpmMin: 170,
      bpmMax: 170,
    } as never);
    // 带 BOM
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(3));
    expect(xml).toContain("魔理沙test");
    expect(xml).toContain("まりさてすと");
    expect(xml).toContain("<integer>999100066</integer>");
    expect(xml).toContain("<key>Version</key>");
  });

  it("& < > 会被转义", () => {
    const bytes = buildInfoXml({ title: "A&B<C>", levels: { basic: 1, medium: 1, hard: 1 } } as never);
    const xml = new TextDecoder().decode(bytes.subarray(3));
    expect(xml).toContain("A&amp;B&lt;C&gt;");
  });

  it("有反射目标的音符要带 0x20 位（Just Reflec 源）", () => {
    const chart: ChartData = {
      notes: [
        note({ id: "a", side: "red", lane: 3, time: 1000 }),
        note({ id: "b", side: "blue", lane: 2, time: 1600 }),
      ],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [{ from: "a", to: "b" }],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].flags & 0x20).toBe(0x20); // 源带 0x20
    expect(back.notes[1].flags & 0x20).toBe(0); // 目标不带
    expect(back.notes[0].reflect).toEqual([1]);
  });

  it("chain 音符带 0x08，plain 音符带 0x01", () => {
    const chart: ChartData = {
      notes: [
        note({ id: "a", side: "red", lane: 3, time: 1000 }),
        note({ id: "b", side: "red", lane: 3, time: 1300 }),
        note({ id: "c", side: "blue", lane: 1, time: 2000, plain: true }),
      ],
      chains: [["a", "b"]],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].flags & 0x08).toBe(0x08);
    expect(back.notes[1].flags & 0x08).toBe(0x08);
    expect(back.notes[2].flags & 0x01).toBe(0x01);
    expect(back.notes[0].chain?.next).toBe(1);
  });

  it("chain 的 seg 是链内序号，time 是到下一颗的间隔", () => {
    const chart: ChartData = {
      notes: [
        note({ id: "a", side: "red", lane: 2, time: 1000 }),
        note({ id: "b", side: "red", lane: 2, time: 1500 }),
        note({ id: "c", side: "red", lane: 2, time: 1800 }),
      ],
      chains: [["a", "b", "c"]],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 6000 }));
    expect(back.notes.map((n) => n.chain?.seg)).toEqual([0, 1, 2]);
    expect(back.notes.map((n) => n.chain?.time)).toEqual([500, 300, 0]);
    expect(back.notes.map((n) => n.chain?.last)).toEqual([0xffff, 0, 1]);
    expect(back.notes.map((n) => n.chain?.next)).toEqual([1, 2, 0xffff]);
  });

  it("fromNote 指向反射源，没有源就是 0xFFFF", () => {
    const chart: ChartData = {
      notes: [
        note({ id: "a", side: "red", lane: 2, time: 1000 }),
        note({ id: "b", side: "blue", lane: 3, time: 1600 }),
      ],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [{ from: "a", to: "b" }],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].fromNote).toBe(0xffff);
    expect(back.notes[1].fromNote).toBe(0);
  });

  it("sameTimeReflects / 额外 flags 位原样回写", () => {
    const chart: ChartData = {
      notes: [
        note({ id: "a", side: "red", lane: 2, time: 1000, raw: { sameTimeReflects: 5, extraFlags: 0x42 } }),
      ],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].sameTimeReflects).toBe(5);
    expect(back.notes[0].flags & 0x42).toBe(0x42);
  });
});
