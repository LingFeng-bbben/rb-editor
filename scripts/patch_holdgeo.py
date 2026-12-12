import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 1) 条子上端圆头的圆心落在尾巴时间点上（原来 -18 + 15 = -3）
old_body = """  left: 50%;
  top: -18px;
  bottom: -12px;
  width: 30px;"""
new_body = """  left: 50%;
  /* 上端圆头半径 15，top:-15 让圆心正好在尾巴时间点 */
  top: -15px;
  bottom: -12px;
  width: 30px;"""
assert old_body in s
s = s.replace(old_body, new_body, 1)

# 2) 尾盖：贴图里环心（弦）在 26/96 ≈ 27%，把弦放到时间点上
old_cap = """  left: 50%;
  top: -21px;
  width: 36px;
  height: 18px;"""
new_cap = """  left: 50%;
  /* 尾盖贴图里环心在 26/96 ≈ 27% 处 */
  top: -5px;
  width: 36px;
  height: 18px;"""
assert old_cap in s
s = s.replace(old_cap, new_cap, 1)

# 3) hold 头：环心在贴图 88/150 ≈ 58.7%，28px 高 → 16.4px
old_head = "  transform: translate(-50%, -10px);"
new_head = "  /* head 贴图环心在 88/150，28px 高约 16.4px */\n  transform: translate(-50%, -16px);"
assert old_head in s
s = s.replace(old_head, new_head, 1)

# 4) 双压光圈跟着 head 的真实环心走
s = s.replace("  /* head 贴图里环心在 54/150，约 36% 处，不是元素中心 */\n  top: 36%;", "  /* head 贴图里环心在 88/150 ≈ 59%，不是元素中心 */\n  top: 59%;")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("hold geometry updated")
