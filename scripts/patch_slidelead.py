import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()

# 1) 时间基准回到 hitTime
s = s.replace(
    """      // slide 的时间基准是 startTime：路径点（start+187ms 起）才是它之后的轨迹
      time: kind === "slide" ? n.startTime : n.hitTime || n.startTime,""",
    """      time: n.hitTime || n.startTime,""",
)

# 2) 路径点按「相对 spawn 的偏移」平移到 hit 之后
old = """      const segs = (segsByNote.get(n.number) ?? []).slice().sort((a, b) => a.seg - b.seg);
      const startLane = n.position <= 6 ? n.position : segs[0]?.lane ?? 0;
      const path = [
        { lane: startLane, time: n.startTime },
        ...segs.map((s) => ({ lane: s.lane, time: s.time })),
      ];"""
new = """      const segs = (segsByNote.get(n.number) ?? []).slice().sort((a, b) => a.seg - b.seg);
      const startLane = n.position <= 6 ? n.position : segs[0]?.lane ?? 0;
      // 段表里的时间相对 spawn，整体平移到 hit 之后，路径才是音符前方的轨迹
      const lead = (n.hitTime || n.startTime) - n.startTime;
      const path = [
        { lane: startLane, time: n.startTime + lead },
        ...segs.map((s) => ({ lane: s.lane, time: s.time + lead })),
      ];"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide path anchored at hitTime")
