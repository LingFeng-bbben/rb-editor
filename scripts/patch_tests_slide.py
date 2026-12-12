import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.test.ts"
s = io.open(p, encoding="utf-8").read()

extra = '''
describe("slide 路径时间", () => {
  it("段表时间相对 spawn，路径整体平移到 hit 之后", () => {
    const note = rbNote({ number: 0, type: 2, position: 3, startTime: 1000, flyTime: 2000, hitTime: 3000 });
    const c: RbChart = {
      version: 14,
      bpm: 160,
      endTime: 60000,
      notes: [note],
      bpms: [],
      slides: [
        { number: 0, seg: 0, lane: 5, time: 1187, fly: 0 },
        { number: 0, seg: 1, lane: 2, time: 1375, fly: 0 },
        { number: 0, seg: 2, lane: 4, time: 1562, fly: 0 },
      ],
    } as unknown as RbChart;
    const out = chartToNotes(c, 1);
    const s0 = out[0];
    expect(s0.kind).toBe("slide");
    expect(s0.time).toBe(3000); // 头仍在 hit
    expect(s0.slidePath!.map((p) => p.time)).toEqual([3000, 3187, 3375, 3562]);
    expect(s0.slidePath!.map((p) => p.lane)).toEqual([3, 5, 2, 4]);
    expect(s0.slidePath!.every((p) => p.time >= s0.time)).toBe(true); // 路径只在音符前方
  });
});
'''
s = s.rstrip() + "\n" + extra
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide path test added")
