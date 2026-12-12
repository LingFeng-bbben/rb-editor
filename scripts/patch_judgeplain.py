import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

start = s.index(".judge__line {")
end = s.index(".judge__label {")
new = """.judge__line {
  position: absolute;
  left: 14px;
  right: 14px;
  top: -1px;
  height: 2px;
  background: #ff3b52;
}

"""
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("judge line plain red")
