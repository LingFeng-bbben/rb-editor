import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.test.ts"
s = io.open(p, encoding="utf-8").read()

extra = '''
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
'''
s = s.rstrip() + "\n" + extra
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("chain lane tests added")
