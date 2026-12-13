import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.test.ts"
s = io.open(p, encoding="utf-8").read()
old = '''  it("VO 音符（无 vo）：voFlag=0，position 存入场方向", () => {
    const chart: ChartData = {
      notes: [note({ id: "d", side: "blue", lane: 6, time: 1000, vo: false, voDir: 4 })],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].voFlag).toBe(0);
    expect(back.notes[0].position).toBe(4);
  });'''
new = '''  it("普通音符：voFlag=0，position 就是轨道（voDir 不写入）", () => {
    const chart: ChartData = {
      notes: [note({ id: "d", side: "blue", lane: 6, time: 1000, vo: false, voDir: 4 })],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].voFlag).toBe(0);
    expect(back.notes[0].position).toBe(6);
  });'''
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("test aligned")
