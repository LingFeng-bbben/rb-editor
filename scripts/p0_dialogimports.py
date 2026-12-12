import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Dialogs.tsx"
s = io.open(p, encoding="utf-8").read()
old = 'import type { ReactNode } from "react";'
new = 'import { useRef, useState, type ReactNode } from "react";\nimport type { RbInfo } from "../rb/package";'
if old in s:
    s = s.replace(old, new, 1)
else:
    print("header not found:", s.splitlines()[0])
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("done")
