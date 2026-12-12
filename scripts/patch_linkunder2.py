import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("  const linkUnder = (clientX: number, clientY: number): string | null => {")
end = s.index("  const syncHover = (e: React.MouseEvent) => {")
new = '''  /** 点到线段的距离 */
  const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };

  const linkUnder = (clientX: number, clientY: number): string | null => {
    const el = fieldRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const mx = clientX - rect.left;
    // 连线画在 scroll-y 层里（已经被 now 平移过），这里换回静态坐标再比距离
    const my = clientY - rect.top - nowRef.current * pxPerMs();
    let best: string | null = null;
    let bestD = 8;
    const N = 28;
    for (const l of links) {
      const a = point(l.from);
      const b = point(l.to);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2 - Math.min(46, Math.abs(a.x - b.x) * 0.12 + 18);
      let prevX = a.x;
      let prevY = a.y;
      for (let i = 1; i <= N; i++) {
        const t = i / N;
        const it = 1 - t;
        const x = it * it * a.x + 2 * it * t * cx + t * t * b.x;
        const y = it * it * a.y + 2 * it * t * cy + t * t * b.y;
        const d = segDist(mx, my, prevX, prevY, x, y);
        if (d < bestD) {
          bestD = d;
          best = linkKey(l);
        }
        prevX = x;
        prevY = y;
      }
    }
    return best;
  };

'''
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("linkUnder precise")
