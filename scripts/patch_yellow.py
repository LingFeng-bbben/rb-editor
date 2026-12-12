import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = "  const targetIds = useMemo(() => new Set(links.map((l) => l.to)), [links]);"
new = """  // 黄色标记给连线的起点（第一个、第二个…），终点（最后一个）不标
  const targetIds = useMemo(() => new Set(links.map((l) => l.from)), [links]);"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("yellow = link source")
