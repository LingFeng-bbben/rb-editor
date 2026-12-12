import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    """/** 反射配对：源 → 目标 */""",
    """/** RBFF 的 chain 块（flags & 0x08）→ 分组 */
export function chartChains(chart: RbChart): string[][] {
  const nextOf = new Map<number, number>();
  const hasPrev = new Set<number>();
  for (const n of chart.notes) {
    if (!n.chain) continue;
    if (n.chain.last !== 0xffff) hasPrev.add(n.number);
    if (n.chain.next !== 0xffff) nextOf.set(n.number, n.chain.next);
  }
  const groups: string[][] = [];
  const seen = new Set<number>();
  for (const n of chart.notes) {
    if (!n.chain || seen.has(n.number) || hasPrev.has(n.number)) continue;
    const group: string[] = [];
    let cur: number | undefined = n.number;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      group.push(`n${cur}`);
      cur = nextOf.get(cur);
    }
    if (group.length >= 2) groups.push(group);
  }
  return groups;
}

/** 同侧同时押：同一侧、同一时间（±1ms）有 2 个以上音符 */
export function markSim(notes: MNote[]): MNote[] {
  const counts = new Map<string, number>();
  for (const n of notes) {
    const k = `${n.side}:${Math.round(n.time)}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let dirty = false;
  const out = notes.map((n) => {
    const sim = (counts.get(`${n.side}:${Math.round(n.time)}`) ?? 0) > 1;
    if (sim === !!n.sim) return n;
    dirty = true;
    return { ...n, sim };
  });
  return dirty ? out : notes;
}

/** 反射配对：源 → 目标 */""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("toEditor ok", "chartChains" in s, "markSim" in s)
