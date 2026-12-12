import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.test.ts"
s = io.open(p, encoding="utf-8").read()

extra = '''
describe("v11 轨道规则", () => {
  it("v11 主轨不存轨道（position 恒 0）→ 全部按随机分配，不能都落在 0 轨", () => {
    const notes: RbNote[] = [];
    for (let i = 0; i < 60; i++) {
      notes.push(rbNote({ number: i, position: 0, flags: 0x14, hitTime: 1000 + i * 400 }));
    }
    const c: RbChart = { version: 11, bpm: 150, endTime: 60000, notes, bpms: [], slides: [] };
    const out = chartToNotes(c, 3);
    const lanes = new Set(out.map((n) => n.lane));
    expect(lanes.size).toBeGreaterThanOrEqual(5);
  });

  it("v11 上排音符保留自己的 position", () => {
    const notes = [
      rbNote({ number: 0, isTop: 1, position: 2, hitTime: 2000 }),
      rbNote({ number: 1, isTop: 1, position: 0, hitTime: 3000 }),
    ];
    const c: RbChart = { version: 11, bpm: 150, endTime: 60000, notes, bpms: [], slides: [] };
    const out = chartToNotes(c, 1);
    expect(out.map((n) => n.lane)).toEqual([2, 0]);
    expect(out.every((n) => !n.random)).toBe(true);
  });

  it("v13 用 position=0xFFFF 标随机，且不会因为 0x10 位误判", () => {
    const notes = [
      rbNote({ number: 0, position: 3, flags: 0x34, hitTime: 1000 }),
      rbNote({ number: 1, position: 0xffff, hitTime: 2000 }),
    ];
    const out = chartToNotes(chart(notes), 1);
    expect(out[0].random).toBe(false);
    expect(out[0].lane).toBe(3);
    expect(out[1].random).toBe(true);
  });
});
'''

s = s.rstrip() + "\n" + extra
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("tests added")
