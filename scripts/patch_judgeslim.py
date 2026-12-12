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
  border-radius: 1px;
  background: linear-gradient(
    90deg,
    rgba(255, 70, 88, 0) 0%,
    rgba(255, 70, 88, 0.9) 5%,
    rgba(255, 96, 110, 1) 50%,
    rgba(255, 70, 88, 0.9) 95%,
    rgba(255, 70, 88, 0) 100%
  );
  box-shadow:
    0 0 8px rgba(255, 60, 90, 0.6),
    0 0 20px rgba(255, 40, 70, 0.28);
}

"""
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("judge line slim")
