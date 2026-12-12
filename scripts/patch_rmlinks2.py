import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) props
s = s.replace(
    "  onAddLink: (from: string, to: string) => void;",
    "  onAddLink: (from: string, to: string) => void;\n  onRemoveLinks: (keys: string[]) => void;",
)
s = s.replace("  onAddLink,", "  onAddLink,\n  onRemoveLinks,", 1)

# 2) 右键：反射工具只删亮起的连线
old = """  const onContextMenu = (e: React.MouseEvent) => {
    const id = idAt(e);
    if (!id) return;
    if (tool === "chain") {"""
new = """  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    // 反射工具：只删当前亮起的连线，绝不删音符
    if (tool === "reflect") {
      const id = idAt(e);
      const lit = hoverLinks.length
        ? hoverLinks
        : id
          ? links
              .filter((l) => l.from === id || l.to === id)
              .map((l) => `${l.from}-${l.to}`)
          : [];
      if (lit.length) onRemoveLinks(lit);
      return;
    }
    const id = idAt(e);
    if (!id) return;
    if (tool === "chain") {"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("context menu reflect-delete ok")
