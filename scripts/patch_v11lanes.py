import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()

old = """  // v13+ 用 position=0xFFFF 表示随机轨；v11 没有这个值，改用 flags 的 0x10 位
  const positionRandom = chart.notes.some((n) => n.position === 0xffff);
  const randomOf = (n: RbNote) =>
    positionRandom ? n.position === 0xffff : (n.flags & 0x10) !== 0;"""
new = """  // 轨道信息各家版本不一样：
  // - v13+：position = 0..6，随机用 0xFFFF
  // - v11：主轨音符根本不存轨道（position 恒 0），上排才存 0..2，只能整体随机
  const positionRandom = chart.notes.some((n) => n.position === 0xffff);
  const noMainLanes = chart.version <= 11;
  const randomOf = (n: RbNote) => {
    if (n.isTop === 1) return false; // 上排轨道总是固定
    if (noMainLanes) return true;
    return positionRandom ? n.position === 0xffff : (n.flags & 0x10) !== 0;
  };"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("v11 lane rule ok")
