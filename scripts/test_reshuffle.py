import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.test.ts"
s = io.open(p, encoding="utf-8").read()

extra = '''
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
'''
s = s.rstrip() + "\n" + extra
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("reshuffle tests added")
