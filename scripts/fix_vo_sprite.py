import io

# ---------- 1) vo 音符用箭头贴图（slide_up），普通音符保持原样 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
    """.note--vo {
  background-image: url("/assets/parts/vo_red.png");
}

.note--vo.note--blue {
  background-image: url("/assets/parts/vo_blue.png");
}""",
    """/* voFlag = 2：直着下落的「箭头」音符 */
.note--vo {
  background-image: url("/assets/parts/slide_up_red.png");
}

.note--vo.note--blue {
  background-image: url("/assets/parts/slide_up_blue.png");
}""",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("vo sprite -> arrow")
