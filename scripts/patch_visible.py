import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("  const mine = notes.filter(")
end = s.index("  // 音符容器从表头下方开始，坐标要减去 HEADER_H")
new = '''  // 池化：按整段区间判断可见，超长 hold 不会因为头在窗口外被裁掉
  const mine = notes.filter((n) => n.side === side && noteVisible(n, range));

'''
s = s[:start] + new + s[end:]

if 'from "../notes"' not in s:
    s = s.replace(
        'import type { MNote } from "../mock";',
        'import type { MNote } from "../mock";\nimport { noteVisible } from "../notes";',
    )

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("sidetrack visible ok", "noteVisible" in s)
