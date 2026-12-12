import io

# 1) assignRandomLanes：链头随机、后面跟随
p = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.ts"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "export function assignRandomLanes(notes: MNote[], seed: number): MNote[] {",
    "export function assignRandomLanes(\n  notes: MNote[],\n  seed: number,\n  chains: string[][] = [],\n): MNote[] {",
)
s = s.replace(
    "  const out = notes.map((n) => ({ ...n }));",
    """  const out = notes.map((n) => ({ ...n }));

  // 链：只有链头参与随机，后面的音符跟随链头轨道
  const headOf = new Map<string, string>();
  for (const group of chains) {
    for (let i = 1; i < group.length; i++) headOf.set(group[i], group[0]);
  }
  const laneById = new Map<string, number>();""",
)

old = """    const busy: { lane: number; start: number; end: number }[] = [];
    for (const n of mine) {
      if (!n.random) busy.push({ lane: n.lane, start: n.time - 40, end: n.time + spanOf(n) });
    }"""
new = """    const busy: { lane: number; start: number; end: number }[] = [];
    for (const n of mine) {
      if (!n.random) {
        busy.push({ lane: n.lane, start: n.time - 40, end: n.time + spanOf(n) });
        laneById.set(n.id, n.lane);
      }
    }"""
assert old in s
s = s.replace(old, new)

old2 = """      const start = n.time - 40;
      const end = n.time + spanOf(n);
      // 每条轨道的冲突数，取冲突最少的那些随机挑一条"""
new2 = """      const start = n.time - 40;
      const end = n.time + spanOf(n);

      // 链里除链头外的音符：直接用链头的轨道
      const head = headOf.get(n.id);
      const forced = head !== undefined ? laneById.get(head) : undefined;
      if (forced !== undefined) {
        n.lane = forced;
        busy.push({ lane: forced, start, end });
        continue;
      }

      // 每条轨道的冲突数，取冲突最少的那些随机挑一条"""
assert old2 in s
s = s.replace(old2, new2)

s = s.replace(
    """      const lane = candidates[Math.floor(rnd() * candidates.length) % candidates.length];
      n.lane = lane;
      busy.push({ lane, start, end });""",
    """      const lane = candidates[Math.floor(rnd() * candidates.length) % candidates.length];
      n.lane = lane;
      laneById.set(n.id, lane);
      busy.push({ lane, start, end });""",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# 2) chartToNotes 把链传进去
p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
t = io.open(p2, encoding="utf-8").read()
t = t.replace("  return assignRandomLanes(out, seed);", "  return assignRandomLanes(out, seed, chartChains(chart));")
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

print("chain-follow lanes ok")
