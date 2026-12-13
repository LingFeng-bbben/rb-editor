import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 1) 所有贴图规则限定到 .note，避免长按容器（.long 也带 note--random）被贴上音符图
s = s.replace(
    """.note--red {
  background-image: url("/assets/parts/vo_red.png");
}

.note--blue {
  background-image: url("/assets/parts/vo_blue.png");
}""",
    """.note.note--red {
  background-image: url("/assets/parts/vo_red.png");
}

.note.note--blue {
  background-image: url("/assets/parts/vo_blue.png");
}""",
)

s = s.replace(
    """/* 斜入（voFlag 2/3/6）：金色心形贴图 */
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
}""",
    """/* 斜入（voFlag 2/3/6）：金色心形贴图 */
.note.note--vo {
  background-image: url("/assets/parts/vo_gold_red.png");
}

.note.note--vo.note--blue {
  background-image: url("/assets/parts/vo_gold_blue.png");
}

/* 随机轨音符、flags 带 0x01 的音符：普通圆贴图 */
.note.note--random,
.note.note--plain {
  background-image: url("/assets/parts/note_red.png");
}

.note.note--random.note--blue,
.note.note--plain.note--blue {
  background-image: url("/assets/parts/note_blue.png");
}""",
)

s = s.replace(
    """.note--top {
  width: 34px;""",
    """.note.note--top {
  width: 34px;""",
)
s = s.replace(
    """.note--top.note--blue {
  background-image: url("/assets/parts/top_blue.png");
}""",
    """.note.note--top.note--blue {
  background-image: url("/assets/parts/top_blue.png");
}""",
)
s = s.replace(
    """.note--target {
  width: 36px;""",
    """.note.note--target {
  width: 36px;""",
)
s = s.replace(
    """.note--target.note--blue {
  background-image: url("/assets/parts/target_blue.png");
}""",
    """.note.note--target.note--blue {
  background-image: url("/assets/parts/target_blue.png");
}""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("sprite rules scoped to .note")
