import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

old = """/* 斜入（voFlag 2/3/6）与 flags 带 0x01 的音符用普通圆贴图 */
.note--vo,
.note--plain {
  background-image: url("/assets/parts/note_red.png");
}

.note--vo.note--blue,
.note--plain.note--blue {
  background-image: url("/assets/parts/note_blue.png");
}"""
new = """/* 斜入（voFlag 2/3/6）：金色心形贴图 */
.note--vo {
  background-image: url("/assets/parts/vo_gold_red.png");
}

.note--vo.note--blue {
  background-image: url("/assets/parts/vo_gold_blue.png");
}

/* 随机轨音符、flags 带 0x01 的音符：普通圆贴图 */
.note--random,
.note--plain {
  background-image: url("/assets/parts/note_red.png");
}

.note--random.note--blue,
.note--plain.note--blue {
  background-image: url("/assets/parts/note_blue.png");
}"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("sprite rules v3")
