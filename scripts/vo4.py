import io

# ---------- 测试：VO 往返 + 随机轨避让 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.test.ts"
s = io.open(p, encoding="utf-8").read()
extra = '''
  it("VO 音符：position 存方向、voFlag=2，往返不丢", () => {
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
'''
# 插到最后一个 }); 之前
idx = s.rindex("});")
s = s[:idx] + extra + s[idx:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.test.ts"
t = io.open(p2, encoding="utf-8").read()
t = t.replace(
    'import { assignRandomLanes } from "./random";',
    'import { assignRandomLanes, pickFreeLane } from "./random";',
)
t = t.rstrip() + '''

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
'''
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("vo + lane tests added")
