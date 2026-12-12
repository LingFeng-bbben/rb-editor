import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()
old = 'import type { RbChart } from "./rbff";'
new = 'import type { RbChart, RbNote } from "./rbff";'
assert old in s
s = s.replace(old, new, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok")
