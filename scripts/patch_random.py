import io

# 随机轨分配：并列时随机挑，避免全挤在 0 轨
p = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.ts"
s = io.open(p, encoding="utf-8").read()

start = s.index("export function assignRandomLanes(")
new = '''export function assignRandomLanes(notes: MNote[], seed: number): MNote[] {
  const rnd = mulberry32(seed || 1);
  const out = notes.map((n) => ({ ...n }));

  for (const side of ["red", "blue"] as const) {
    const mine = out.filter((n) => n.side === side);
    const busy: { lane: number; start: number; end: number }[] = [];
    for (const n of mine) {
      if (!n.random) busy.push({ lane: n.lane, start: n.time - 40, end: n.time + spanOf(n) });
    }

    const randoms = mine.filter((n) => n.random).sort((a, b) => a.time - b.time);
    for (const n of randoms) {
      const start = n.time - 40;
      const end = n.time + spanOf(n);
      // 每条轨道的冲突数，取冲突最少的那些随机挑一条
      const conflicts = new Array(7).fill(0) as number[];
      for (const b of busy) {
        if (start < b.end && end > b.start) conflicts[b.lane] += 1;
      }
      const minConflict = Math.min(...conflicts);
      const candidates: number[] = [];
      for (let lane = 0; lane < 7; lane++) {
        if (conflicts[lane] === minConflict) candidates.push(lane);
      }
      const lane = candidates[Math.floor(rnd() * candidates.length) % candidates.length];
      n.lane = lane;
      busy.push({ lane, start, end });
    }
  }
  return out;
}
'''
s = s[:start] + new
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("random lanes ok")
