import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

old = """/* 斜入（voFlag 2/3/6）：金色心形贴图 */
.note.note--vo {
  background-image: url("/assets/parts/vo_gold_red.png");
}

.note.note--vo.note--blue {
  background-image: url("/assets/parts/vo_gold_blue.png");
}"""
new = """/* 斜入（voFlag 2/3/6）：普通心形；只有「被反射的」才用金色心 */
.note.note--vo {
  background-image: url("/assets/parts/vo_red.png");
}

.note.note--vo.note--blue {
  background-image: url("/assets/parts/vo_blue.png");
}

.note.note--vo.note--target {
  background-image: url("/assets/parts/vo_gold_red.png");
}

.note.note--vo.note--target.note--blue {
  background-image: url("/assets/parts/vo_gold_blue.png");
}"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("gold only for reflected VO")
