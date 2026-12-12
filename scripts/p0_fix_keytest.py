import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\blowfish.test.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { KEYS } from "./keys";', 'import { K1, K2 } from "./keys";')
s = s.replace("const key = KEYS.K2;", "const key = K2;")
s = s.replace("let key = KEYS.K2;", "let key = K2;")
s = s.replace("key = KEYS.K1;", "key = K1;")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("keys fixed")
