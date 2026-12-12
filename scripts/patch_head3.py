import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# head 的环心实测在 51/150 ≈ 34%（白色描边量出来的），28px 高约 10px
old_head = "  /* head 贴图环心在 88/150，28px 高约 16.4px */\n  transform: translate(-50%, -16px);"
new_head = "  /* head 贴图里 puck 圆心在 ~51/150，28px 高约 10px */\n  transform: translate(-50%, -10px);"
assert old_head in s
s = s.replace(old_head, new_head, 1)

s = s.replace("  /* head 贴图里环心在 88/150 ≈ 59%，不是元素中心 */\n  top: 59%;", "  /* head 贴图里 puck 圆心在 ~34%，不是元素中心 */\n  top: 34%;")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("head back to 34% / -10px")
