import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.ts"
s = io.open(p, encoding="utf-8").read()

old = """  w.u16(notes.length);
  w.u16(0);
  w.u16(notes.filter((n) => n.kind === "slide").length);
  w.zeros(2);
  w.u16(chart.bpmEvents.filter((b) => b.time > 0).length);
  w.zeros(2);
  w.zeros(4);
  const slideCountAt = 36;"""
new = """  const bpmCount = chart.bpmEvents.filter((b) => b.time > 0 && b.bpm > 0).length;
  // free_count = spawn < 1 的音符数（没有时直接放开的那些）
  let freeCount = 0;
  for (const n of notes) {
    const fly = Math.max(1, Math.round((n as unknown as { fly?: number }).fly ?? chart.flyTime ?? 2400));
    if (Math.round(n.time) - fly < 1) freeCount++;
  }
  w.u16(notes.length); // 28
  w.u16(bpmCount); // 30
  w.u16(freeCount); // 32
  w.zeros(2); // 34
  const slideCountAt = 36;
  w.u32(0); // 36 → 回填
  w.zeros(4); // 40"""
assert old in s
s = s.replace(old, new)

s = s.replace(
    "    w.u32(inChain ? 0x0c : 0x04); // flags：0x04 固定轨，0x08 链",
    "    w.u32(inChain ? 0x1c : 0x14); // flags：照抄参考实现（0x10|0x04），链再加 0x08",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("header fixed")
