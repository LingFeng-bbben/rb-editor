import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

# 尾盖：环心在贴图底边（100%，y=96/96），所以整个 cap 底边对齐尾巴时间点
old = """  left: 50%;
  /* 尾盖贴图里环心在 26/96 ≈ 27% 处 */
  top: -5px;
  width: 36px;
  height: 18px;"""
new = """  left: 50%;
  /* 尾盖贴图里环心在底边（100%，y=96/96），底边对齐尾巴时间点 */
  top: -18px;
  width: 36px;
  height: 18px;"""
assert old in s
s = s.replace(old, new, 1)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("cap anchored at bottom edge")
