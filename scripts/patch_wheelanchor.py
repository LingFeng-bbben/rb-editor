import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

old = """      pushNow(target);
      offsetRef.current = target;
      if (!playingRef.current) return;"""
new = """      pushNow(target);
      offsetRef.current = target;
      if (!playingRef.current) return;
      // 播放中：先把平滑时钟的锚点挪过去，否则下一帧就会被 tick 拉回原位
      smoothRef.current = { perf: performance.now(), pos: target };"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("anchor moved on wheel")
