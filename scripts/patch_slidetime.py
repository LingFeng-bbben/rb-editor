import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()

old = """    const item: MNote = {
      id: `n${n.number}`,
      side: n.color === 0 ? "red" : "blue",
      lane: isRandom ? 0 : n.position,
      top,
      time: n.hitTime || n.startTime,"""
new = """    const item: MNote = {
      id: `n${n.number}`,
      side: n.color === 0 ? "red" : "blue",
      lane: isRandom ? 0 : n.position,
      top,
      // slide 的时间基准是 startTime：路径点（start+187ms 起）才是它之后的轨迹
      time: kind === "slide" ? n.startTime : n.hitTime || n.startTime,"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide time base = startTime")
