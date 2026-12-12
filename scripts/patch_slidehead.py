import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

old = """      return (
        <>
          {segs}
          {arrows}
          <span
            className={`slide__cap slide__cap--${n.side}`}"""
new = """      return (
        <>
          {segs}
          {arrows}
          {/* slide 的头：和普通音符一样挂在 hit 时间上 */}
          <span className={`note note--${n.side}`} data-id={n.id} style={{ left: x, top: y }} />
          <span
            className={`slide__cap slide__cap--${n.side}`}"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide head glyph added")
