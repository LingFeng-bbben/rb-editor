import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.test.ts"
s = io.open(p, encoding="utf-8").read()

old = '''  it("VO 音符：position 存方向、voFlag=2，往返不丢", () => {
    const chart: ChartData = {
      notes: [note({ id: "v", side: "red", lane: 5, time: 1000, vo: true, voDir: 5 })],
      chains: [],
      bpmEvents: [{ time: 0, bpm: 150 }],
      links: [],
      version: 14,
      flyTime: 2400,
    };
    const back = parseRbff(encodeRbff(chart, { endTime: 4000 }));
    expect(back.notes[0].voFlag).toBe(2);
    expect(back.notes[0].position).toBe(5);
  });'''
new = '''  it("直落音符（vo）：voFlag=2，position 存轨道", () => {
    const chart: ChartData = {
      notes: [note({ id: "v", side: "red", lane: 5, time: 1000, vo: true, voDir: 2 })],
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

  it("VO 音符（无 vo）：voFlag=0，position 存入场方向", () => {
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
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("vo tests updated")
