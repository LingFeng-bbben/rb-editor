import io

# ================= CSS =================
p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 判定线改红色
old = """  background: url("/assets/judgeline.png") center / 100% 100% no-repeat;
  filter: drop-shadow(0 0 12px rgba(170, 110, 255, 0.35));"""
new = """  background: linear-gradient(
    90deg,
    rgba(255, 60, 84, 0) 0%,
    rgba(255, 64, 88, 0.55) 6%,
    rgba(255, 86, 104, 0.95) 50%,
    rgba(255, 64, 88, 0.55) 94%,
    rgba(255, 60, 84, 0) 100%
  );
  filter: drop-shadow(0 0 12px rgba(255, 60, 90, 0.55));"""
assert old in s
s = s.replace(old, new)

s = s.replace(
    """  top: 6px;
  height: 1px;
  background: rgba(255, 255, 255, 0.75);""",
    """  top: 6px;
  height: 1px;
  background: linear-gradient(90deg, rgba(255, 120, 130, 0) 0%, rgba(255, 170, 180, 0.9) 20%, rgba(255, 170, 180, 0.9) 80%, rgba(255, 120, 130, 0) 100%);""",
)

# 悬停变实线
s = s.replace(
    """.linkpath {
  fill: none;
  stroke: var(--gold);
  stroke-width: 1;
  stroke-dasharray: 4 6;
  opacity: 0.38;
}""",
    """.linkpath {
  fill: none;
  stroke: var(--gold);
  stroke-width: 1;
  stroke-dasharray: 4 6;
  opacity: 0.38;
  transition: opacity 0.08s linear;
}

/* 悬停到音符或连线上 → 变成实线 */
.linkpath.is-solid {
  stroke-dasharray: none;
  stroke-width: 1.6;
  opacity: 1;
}""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("judge red + link solid css ok")
