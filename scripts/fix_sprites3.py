import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 基础音符贴图改成 vo_red / vo_blue（客户端里直落音符就是这张带箭头的图）
s = s.replace(
    """.note--red {
  background-image: url("/assets/parts/note_red.png");
}

.note--blue {
  background-image: url("/assets/parts/note_blue.png");
}""",
    """.note--red {
  background-image: url("/assets/parts/vo_red.png");
}

.note--blue {
  background-image: url("/assets/parts/vo_blue.png");
}""",
)

# 斜入 / 0x01 位 → 普通圆贴图
s = s.replace(
    """/* 斜入（voFlag 2/3/6）与带 0x01 位的音符用普通圆贴图 */
.note--vo,
.note--plain {
  background-image: url("/assets/parts/note_red.png");
}

.note--vo.note--blue,
.note--plain.note--blue {
  background-image: url("/assets/parts/note_blue.png");
}""",
    """/* 斜入（voFlag 2/3/6）与 flags 带 0x01 的音符用普通圆贴图 */
.note--vo,
.note--plain {
  background-image: url("/assets/parts/note_red.png");
}

.note--vo.note--blue,
.note--plain.note--blue {
  background-image: url("/assets/parts/note_blue.png");
}""",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("base sprite swapped")
