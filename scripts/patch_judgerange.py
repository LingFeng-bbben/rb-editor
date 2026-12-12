import io

# ---------- Playfield：去掉 past 渐变，红线限制在轨道区 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = """        <div className="past" style={{ top: judgeY + 1 }} />
        <div className="judge" style={{ top: judgeY }}>
          <div className="judge__line" />"""
new = """        <div className="judge" style={{ top: judgeY }}>
          <div
            className="judge__line"
            style={{ left: sideX("red"), width: sideX("blue") + SIDE_W - sideX("red") }}
          />"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- CSS：删掉 .past，红线不再用左右定位 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
c = io.open(p2, encoding="utf-8").read()

start = c.index(".past {")
end = c.index(".judge {")
c = c[:start] + c[end:]

c = c.replace(
    """.judge__line {
  position: absolute;
  left: 14px;
  right: 14px;
  top: -1px;
  height: 2px;
  background: #ff3b52;
}""",
    """.judge__line {
  position: absolute;
  /* left / width 由 JSX 按轨道区算，只覆盖能放 note 的范围 */
  top: -1px;
  height: 2px;
  background: #ff3b52;
}""",
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(c)
print("past removed, judge limited to lanes")
