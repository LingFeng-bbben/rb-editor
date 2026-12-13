import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 1) 普通音符（直落）用 vo_red/vo_blue（客户端实测就是这张带箭头的贴图）
old_note = """.note {
  position: absolute;
  width: 36px;
  height: 36px;
  transform: translate(-50%, -50%);
  background-position: center;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  z-index: 2;"""
assert old_note in s

# 找到 .note--red / .note--blue 的贴图定义并交换
import re

s = s.replace(
    """.note--vo {
  background-image: url("/assets/parts/vo_red.png");
}

.note--vo.note--blue {
  background-image: url("/assets/parts/vo_blue.png");
}""",
    """/* 斜入（voFlag 2/3/6）与带 0x01 位的音符用普通圆贴图 */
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
print("css updated")
