import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 1) 普通音符的光环只作用于 .note，别把整条 hold 胶囊也点亮
old1 = """.note--sim::before {
  content: "";
  position: absolute;
  inset: -13px;"""
new1 = """.note.note--sim::before {
  content: "";
  position: absolute;
  inset: -13px;"""
assert old1 in s
s = s.replace(old1, new1)

# 2) 光环对准 head 贴图里的圆心（54/150 ≈ 36%），不是元素几何中心
old2 = """.long.note--sim .long__head::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 54px;
  height: 54px;"""
new2 = """.long.note--sim .long__head::after {
  content: "";
  position: absolute;
  left: 50%;
  /* head 贴图里环心在 54/150，约 36% 处，不是元素中心 */
  top: 36%;
  width: 54px;
  height: 54px;"""
assert old2 in s
s = s.replace(old2, new2)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("sim ring fixed")
