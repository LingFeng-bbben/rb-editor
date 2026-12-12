import io

# ---------- 1) MNote 增加 slidePath ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\mock.ts"
s = io.open(p, encoding="utf-8").read()
if "slidePath" not in s:
    s = s.replace(
        "  slideTo?: { lane: number; time: number };",
        "  slideTo?: { lane: number; time: number };\n  /** 从谱面读出来的 slide 路径（含起点），按时间排序 */\n  slidePath?: { lane: number; time: number }[];",
    )
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- 2) chartToNotes 组装 slide 路径 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
t = io.open(p2, encoding="utf-8").read()

old_head = """  const out: MNote[] = [];
  for (const n of chart.notes) {"""
new_head = """  // slide 节点表：note 编号 → 各段（lane / time）
  const segsByNote = new Map<number, { seg: number; lane: number; time: number }[]>();
  for (const s of chart.slides) {
    const list = segsByNote.get(s.number) ?? [];
    list.push({ seg: s.seg, lane: s.lane, time: s.time });
    segsByNote.set(s.number, list);
  }

  const out: MNote[] = [];
  for (const n of chart.notes) {"""
assert old_head in t
t = t.replace(old_head, new_head)

old_push = """    out.push({
      id: `n${n.number}`,
      side: n.color === 0 ? "red" : "blue",
      lane: isRandom ? 0 : n.position,
      top,
      time: n.hitTime || n.startTime,
      kind,
      longTime: n.longTime,
      vo: n.voFlag === 2,
      random: isRandom,
      target: targets.has(n.number),
    });"""
new_push = """    const item: MNote = {
      id: `n${n.number}`,
      side: n.color === 0 ? "red" : "blue",
      lane: isRandom ? 0 : n.position,
      top,
      time: n.hitTime || n.startTime,
      kind,
      longTime: n.longTime,
      vo: n.voFlag === 2,
      random: isRandom,
      target: targets.has(n.number),
    };

    if (kind === "slide") {
      const segs = (segsByNote.get(n.number) ?? []).slice().sort((a, b) => a.seg - b.seg);
      const startLane = n.position <= 6 ? n.position : segs[0]?.lane ?? 0;
      const path = [
        { lane: startLane, time: n.startTime },
        ...segs.map((s) => ({ lane: s.lane, time: s.time })),
      ];
      if (path.length >= 2) {
        item.slidePath = path;
        item.slideTo = path[path.length - 1];
        item.lane = startLane;
        item.random = false;
      }
    }

    out.push(item);"""
assert old_push in t
t = t.replace(old_push, new_push)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- 3) 随机轨分配跳过 slide ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.ts"
u = io.open(p3, encoding="utf-8").read()
u = u.replace(
    "      if (n.random || inChain.has(n.id)) continue;",
    "      if (n.random || inChain.has(n.id) || n.kind === \"slide\") continue;",
)
u = u.replace(
    "    const randoms = mine.filter((n) => n.random && !inChain.has(n.id)).sort((a, b) => a.time - b.time);",
    "    const randoms = mine\n      .filter((n) => n.random && !inChain.has(n.id) && n.kind !== \"slide\")\n      .sort((a, b) => a.time - b.time);",
)
io.open(p3, "w", encoding="utf-8", newline="\n").write(u)

print("slide path data ok")
