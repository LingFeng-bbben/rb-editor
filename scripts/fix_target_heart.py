import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

old = """.note.note--target {
  width: 36px;"""
assert old in s
# 找到 target 规则整段替换
start = s.index(".note.note--target {")
end = s.index(".note.note--sim::before")
new = """/* 反射目标：心形音符用金色心，圆形音符（随机/0x01）用金色圆 */
.note.note--target {
  width: 36px;
  height: 36px;
  background-image: url("/assets/parts/vo_gold_red.png");
}

.note.note--target.note--blue {
  background-image: url("/assets/parts/vo_gold_blue.png");
}

.note.note--target.note--random,
.note.note--target.note--plain {
  background-image: url("/assets/parts/target_red.png");
}

.note.note--target.note--random.note--blue,
.note.note--target.note--plain.note--blue {
  background-image: url("/assets/parts/target_blue.png");
}

"""
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("target sprites reworked")
