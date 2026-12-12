import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.test.ts"
s = io.open(p, encoding="utf-8").read()

extra = '''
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
'''
s = s.rstrip() + "\n" + extra
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("chain occupancy tests added")
