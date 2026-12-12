import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = """      if (a.side === b.side) return;
      onAddLink(pendingSource, id);
      setPendingSource(null);"""
new = """      if (a.side === b.side) return;
      // 方向按时间定：更早的那颗当父级（起点），与点击顺序无关
      const fromId = a.time <= b.time ? pendingSource : id;
      const toId = a.time <= b.time ? id : pendingSource;
      onAddLink(fromId, toId);
      setPendingSource(null);"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("link direction by time")
