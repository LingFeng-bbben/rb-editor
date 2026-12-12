import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("  const chainLinks = chains.filter(")
end = s.index("  return (\n    <div className={`side side--${side}`}")
new = '''  // 链只画两端都在可见窗口内的段（池化后端点可能被裁掉）
  const byId = new Map(mine.map((n) => [n.id, n]));
  const chainLinks = chains.flatMap((group) =>
    group.slice(0, -1).flatMap((id, idx) => {
      const na = byId.get(id);
      const nb = byId.get(group[idx + 1]);
      if (!na || !nb) return [];
      const x = (na.top ? topLaneX(side, na.lane) : mainLaneX(side, na.lane)) - sideX(side);
      const y1 = yFor(na.time, y0, 0);
      const y2 = yFor(nb.time, y0, 0);
      return [{ key: `${id}-${group[idx + 1]}`, x, top: Math.min(y1, y2), h: Math.abs(y1 - y2), isTop: !!na.top }];
    }),
  );

'''
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("chainlinks guarded")
