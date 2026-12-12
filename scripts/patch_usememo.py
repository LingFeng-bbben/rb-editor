import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()
old = 'import { useCallback, useEffect, useRef, useState } from "react";'
new = 'import { useCallback, useEffect, useMemo, useRef, useState } from "react";'
if old in s:
    s = s.replace(old, new)
    print("replaced")
else:
    print("not found:", [l for l in s.splitlines() if "from \"react\"" in l])
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
