import { describe, expect, it } from "vitest";
import { assignRandomLanes, pickFreeLane } from "./random";
import type { MNote } from "../project";

function n(over: Partial<MNote>): MNote {
  return {
    id: Math.random().toString(36),
    side: "red",
    lane: 0,
    time: 0,
    kind: "note",
    ...over,
  } as MNote;
}

describe("assignRandomLanes", () => {
  it("上排音符不允许随机：分配时强制清掉 random", () => {
    const top = n({ id: "t", top: true, random: true, lane: 0, time: 1000 });
    const out = assignRandomLanes([top], 7);
    expect(out[0].random).toBe(false);
    expect(out[0].lane).toBe(0);
  });

  it("随机音符不会落进同轨长按的时间范围", () => {
    const hold = n({ id: "h", random: false, lane: 3, time: 1000, kind: "long", longTime: 2000 });
    const rnd = n({ id: "r", random: true, time: 1500 });
    const out = assignRandomLanes([hold, rnd], 3);
    expect(out[1].lane).not.toBe(3);
  });

  it("同轨相邻音符不会被叠在一起", () => {
    const fixed = [0, 1, 2, 3, 4, 5, 6].map((lane, i) =>
      n({ id: `f${i}`, random: false, lane, time: 5000 }),
    );
    const rnd = n({ id: "r", random: true, time: 5000 });
    const out = assignRandomLanes([...fixed, rnd], 5);
    const used = new Set(fixed.map((f) => f.lane));
    expect(used.has(out[out.length - 1].lane)).toBe(true); // 全被占时只能复用
  });

  it("同一种子结果稳定，不同种子会变", () => {
    const notes = Array.from({ length: 60 }, (_, i) =>
      n({ id: `n${i}`, random: true, time: 1000 + i * 120 }),
    );
    const a = assignRandomLanes(notes, 42).map((x) => x.lane);
    const b = assignRandomLanes(notes, 42).map((x) => x.lane);
    const c = assignRandomLanes(notes, 43).map((x) => x.lane);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("随机音符应散布在多个轨道上", () => {
    const notes = Array.from({ length: 80 }, (_, i) =>
      n({ id: `n${i}`, random: true, time: 1000 + i * 400 }),
    );
    const lanes = new Set(assignRandomLanes(notes, 9).map((x) => x.lane));
    expect(lanes.size).toBeGreaterThanOrEqual(5);
  });

  it("左右两侧互不影响", () => {
    const redHold = n({ id: "h", side: "red", lane: 0, time: 1000, kind: "long", longTime: 2000 });
    const blue = n({ id: "b", side: "blue", lane: 0, time: 1500, random: true });
    const out = assignRandomLanes([redHold, blue], 2);
    const blueLane = out.find((x) => x.id === "b")!.lane;
    expect(out.find((x) => x.id === "h")!.lane).toBe(0);
    expect([0, 1, 2, 3, 4, 5, 6]).toContain(blueLane);
  });
});

describe("1P / 2P 共用随机种子", () => {
  it("同时间的随机音符落在同一轨道", () => {
    const notes = [
      n({ id: "r", side: "red", random: true, time: 1000 }),
      n({ id: "b", side: "blue", random: true, time: 1000 }),
    ];
    const out = assignRandomLanes(notes, 42);
    expect(out.find((x) => x.id === "r")!.lane).toBe(out.find((x) => x.id === "b")!.lane);
  });

  it("两侧固定占用不同时仍按共同的时间配对", () => {
    const hold = n({ id: "h", side: "red", lane: 0, random: false, time: 1000, kind: "long", longTime: 1000 });
    const notes = [
      hold,
      n({ id: "r", side: "red", random: true, time: 1500 }),
      n({ id: "b", side: "blue", random: true, time: 1500 }),
    ];
    const out = assignRandomLanes(notes, 7);
    const lane = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(lane("r")).toBe(lane("b"));
    expect(lane("r")).not.toBe(0);
  });

  it("某一侧多出随机音符时，同时间的配对仍然一致", () => {
    const notes = [
      n({ id: "r1", side: "red", random: true, time: 1000 }),
      n({ id: "r2", side: "red", random: true, time: 1500 }),
      n({ id: "b2", side: "blue", random: true, time: 1500 }),
    ];
    const out = assignRandomLanes(notes, 9);
    const lane = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(lane("r2")).toBe(lane("b2"));
  });

  it("链头同时间的随机链也会得到相同轨道", () => {
    const notes = [
      n({ id: "ra", side: "red", random: true, time: 1000 }),
      n({ id: "rb", side: "red", random: true, time: 1300 }),
      n({ id: "ba", side: "blue", random: true, time: 1000 }),
      n({ id: "bb", side: "blue", random: true, time: 1300 }),
    ];
    const out = assignRandomLanes(notes, 5, [
      ["ra", "rb"],
      ["ba", "bb"],
    ]);
    const lane = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(lane("ra")).toBe(lane("rb"));
    expect(lane("ba")).toBe(lane("bb"));
    expect(lane("ra")).toBe(lane("ba"));
  });
});

describe("chain 跟随链头", () => {
  it("链里除链头外都落在链头的轨道上", () => {
    const notes = ["a", "b", "c", "d"].map((id, i) =>
      n({ id, random: true, time: 1000 + i * 200 }),
    );
    const out = assignRandomLanes(notes, 3, [["a", "b", "c"], ["d"]]);
    const laneOf = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(laneOf("b")).toBe(laneOf("a"));
    expect(laneOf("c")).toBe(laneOf("a"));
  });

  it("链头是固定轨道时，整条链跟着固定轨道", () => {
    const notes = [
      n({ id: "h", random: false, lane: 5, time: 1000 }),
      n({ id: "b", random: true, time: 1200 }),
      n({ id: "c", random: true, time: 1400 }),
    ];
    const out = assignRandomLanes(notes, 1, [["h", "b", "c"]]);
    expect(out.map((x) => x.lane)).toEqual([5, 5, 5]);
  });

  it("不同链的链头可以落在不同轨道", () => {
    const notes = Array.from({ length: 8 }, (_, i) => n({ id: `n${i}`, random: true, time: 1000 + i * 500 }));
    const out = assignRandomLanes(notes, 8, [
      ["n0", "n1"],
      ["n2", "n3"],
      ["n4", "n5"],
      ["n6", "n7"],
    ]);
    const laneOf = (id: string) => out.find((x) => x.id === id)!.lane;
    const heads = [laneOf("n0"), laneOf("n2"), laneOf("n4"), laneOf("n6")];
    expect(new Set(heads).size).toBeGreaterThan(1);
    for (const [h, f] of [["n0", "n1"], ["n2", "n3"], ["n4", "n5"], ["n6", "n7"]]) {
      expect(laneOf(f)).toBe(laneOf(h));
    }
  });
});

describe("chain 整段占轨", () => {
  it("链覆盖的时间段内，别的随机音符不能落在同一条轨道", () => {
    const chain = ["c0", "c1", "c2"].map((id, i) =>
      n({ id, random: true, time: 1000 + i * 200 }),
    );
    const inside = n({ id: "inside", random: true, time: 1300 });
    const out = assignRandomLanes([...chain, inside], 5, [["c0", "c1", "c2"]]);
    const laneOf = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(new Set(["c0", "c1", "c2"].map(laneOf)).size).toBe(1);
    expect(laneOf("inside")).not.toBe(laneOf("c0"));
  });

  it("链的范围之外，同一轨道可以放别的音符", () => {
    const chain = ["c0", "c1"].map((id, i) => n({ id, random: true, time: 1000 + i * 200 }));
    const far = n({ id: "far", random: true, time: 5000 });
    const out = assignRandomLanes([...chain, far], 2, [["c0", "c1"]]);
    const laneOf = (id: string) => out.find((x) => x.id === id)!.lane;
    // 远处音符不受限制，允许同轨，但必须被分配（0..6）
    expect(laneOf("far")).toBeGreaterThanOrEqual(0);
    expect(laneOf("far")).toBeLessThan(7);
  });

  it("链也会挤开后面过来的随机音符（时间顺序无关）", () => {
    const early = n({ id: "early", random: true, time: 1300 });
    const chain = ["c0", "c1", "c2"].map((id, i) => n({ id, random: true, time: 1000 + i * 200 }));
    const out = assignRandomLanes([early, ...chain], 11, [["c0", "c1", "c2"]]);
    const laneOf = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(laneOf("early")).not.toBe(laneOf("c0"));
  });
});

describe("重新随机（reshuffle）", () => {
  const notes = [
    n({ id: "fixed1", random: false, lane: 2, time: 1000 }),
    n({ id: "fixed2", random: false, lane: 5, time: 2000 }),
    ...Array.from({ length: 20 }, (_, i) =>
      n({ id: `r${i}`, random: true, time: 1500 + i * 400 }),
    ),
  ];

  it("只改动随机音符的轨道，固定音符保持原样", () => {
    const out = assignRandomLanes(notes, 7);
    const laneOf = (id: string) => out.find((x) => x.id === id)!.lane;
    expect(laneOf("fixed1")).toBe(2);
    expect(laneOf("fixed2")).toBe(5);
  });

  it("换种子会得到不同的随机轨道分布", () => {
    const a = assignRandomLanes(notes, 1).filter((x) => x.random).map((x) => x.lane);
    const b = assignRandomLanes(notes, 2).filter((x) => x.random).map((x) => x.lane);
    expect(a).not.toEqual(b);
  });

  it("重新随机不改时间 / 不增删音符", () => {
    const out = assignRandomLanes(notes, 99);
    expect(out).toHaveLength(notes.length);
    expect(out.map((x) => x.time)).toEqual(notes.map((x) => x.time));
  });

  it("链成员仍然跟着链头", () => {
    const chainNotes = ["c0", "c1", "c2"].map((id, i) =>
      n({ id, random: true, time: 1000 + i * 200 }),
    );
    const out = assignRandomLanes(chainNotes, 5, [["c0", "c1", "c2"]]);
    const lanes = out.map((x) => x.lane);
    expect(new Set(lanes).size).toBe(1);
  });
});

describe("pickFreeLane（放置随机音符）", () => {
  const hold = n({ id: "h", side: "red", lane: 3, time: 1000, kind: "long", longTime: 2000, random: false });
  const notes = [hold];

  it("不会选到被长按占用的轨道", () => {
    for (let i = 0; i < 40; i++) {
      expect(pickFreeLane(notes, "red", 1500)).not.toBe(3);
    }
  });

  it("只在同侧找占用（另侧的同一个轨道可以用）", () => {
    const blue = n({ id: "b", side: "blue", lane: 6, time: 1000, random: false });
    const lane = pickFreeLane([...notes, blue], "red", 1200);
    expect(lane).toBeGreaterThanOrEqual(0);
    expect(lane).toBeLessThan(7);
  });

  it("距离很远的长按不算占用", () => {
    const far = n({ id: "f", side: "red", lane: 0, time: 60000, kind: "long", longTime: 3000, random: false });
    const lanes = new Set<number>();
    for (let i = 0; i < 30; i++) lanes.add(pickFreeLane([far], "red", 1000));
    expect(lanes.size).toBeGreaterThan(1);
  });

  it("轨道全被占时仍然返回合法值", () => {
    const all = [0, 1, 2, 3, 4, 5, 6].map((lane, i) =>
      n({ id: `x${i}`, side: "red", lane, time: 1000, random: false }),
    );
    const lane = pickFreeLane(all, "red", 1000);
    expect(lane).toBeGreaterThanOrEqual(0);
    expect(lane).toBeLessThan(7);
  });
});
