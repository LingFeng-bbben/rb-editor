import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()
old = 'import { LINKS, type MNote } from "../mock";'
new = 'import { LINKS, type MNote } from "../mock";\nimport { noteVisible } from "../notes";'
assert old in s and 'noteVisible } from "../notes"' not in s
s = s.replace(old, new, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("import added")
