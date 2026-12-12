import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = """  // 波形数据变化时立刻重画一次（不然要等播放才刷新）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);"""
new = """  // 延迟变化：波形要立刻跟着挪（暂停时也要刷新，不能等播放）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);
  }, [delay]);

  // 波形数据变化时立刻重画一次（不然要等播放才刷新）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("delay redraw effect added")
