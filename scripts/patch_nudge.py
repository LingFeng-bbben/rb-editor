import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 1) 去掉音符的 -3px 旧补偿：网格已经和音符同一个坐标系
old1 = "  transform: translate(-50%, calc(-50% - 3px));"
new1 = "  transform: translate(-50%, -50%);"
assert old1 in s
s = s.replace(old1, new1, 1)

# 2) hold 头的贴图圆心在 36% 处，translate 用 -10px 让圆心正好落在时间点上
old2 = "  transform: translate(-50%, -13px);"
new2 = "  transform: translate(-50%, -10px);"
assert old2 in s
s = s.replace(old2, new2, 1)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("nudge removed")
