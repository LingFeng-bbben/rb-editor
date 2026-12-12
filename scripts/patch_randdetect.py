import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()

old = """export function chartToNotes(chart: RbChart, seed = 1): MNote[] {
  // 被别的音符反射到的目标（不是所有派生音符）
  const targets = new Set<number>();
  for (const n of chart.notes) for (const t of n.reflect) targets.add(t);

  const out: MNote[] = [];
  for (const n of chart.notes) {
    const top = n.isTop === 1;
    const isRandom = n.position === 0xffff || n.position > 6;"""
new = """export function chartToNotes(chart: RbChart, seed = 1): MNote[] {
  // 被别的音符反射到的目标（不是所有派生音符）
  const targets = new Set<number>();
  for (const n of chart.notes) for (const t of n.reflect) targets.add(t);

  // v13+ 用 position=0xFFFF 表示随机轨；v11 没有这个值，改用 flags 的 0x10 位
  const positionRandom = chart.notes.some((n) => n.position === 0xffff);
  const randomOf = (n: RbNote) =>
    positionRandom ? n.position === 0xffff : (n.flags & 0x10) !== 0;

  const out: MNote[] = [];
  for (const n of chart.notes) {
    const top = n.isTop === 1;
    const isRandom = randomOf(n) || n.position > 6;"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("random detection ok")
