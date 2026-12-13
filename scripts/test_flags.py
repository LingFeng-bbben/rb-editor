import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.test.ts"
s = io.open(p, encoding="utf-8").read()
extra = '''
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
'''
idx = s.rindex("});")
s = s[:idx] + extra + s[idx:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("flag tests added")
