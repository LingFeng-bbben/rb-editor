import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = """    } else if (tool === "reflect") {
      if (!id) return;
      if (!pendingSource) setPendingSource(id);
      else if (pendingSource !== id) {
        onAddLink(pendingSource, id);
        setPendingSource(null);
      }
    } else if (tool === "slide") {"""
new = """    } else if (tool === "reflect") {
      if (!id) return;
      if (!pendingSource) {
        setPendingSource(id);
        return;
      }
      if (pendingSource === id) return;
      // 反射只能跨侧：1P 连 2P，同侧不成立
      const a = noteById.get(pendingSource);
      const b = noteById.get(id);
      if (!a || !b) return;
      if (a.side === b.side) return;
      onAddLink(pendingSource, id);
      setPendingSource(null);
    } else if (tool === "slide") {"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("cross-side link only")
