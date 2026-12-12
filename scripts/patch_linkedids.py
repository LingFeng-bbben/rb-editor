import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 由 links 推导「参与连线」「是反射目标」的集合
anchor = "  const noteById = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);"
add = """  const linkedIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of links) {
      set.add(l.from);
      set.add(l.to);
    }
    return set;
  }, [links]);

  const targetIds = useMemo(() => new Set(links.map((l) => l.to)), [links]);

""" + anchor
assert anchor in s
s = s.replace(anchor, add, 1)

# 2) 传给两侧
s = s.replace(
    '<SideTrack side="red" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} />',
    '<SideTrack side="red" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} linked={linkedIds} targets={targetIds} />',
)
s = s.replace(
    '<SideTrack side="blue" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} />',
    '<SideTrack side="blue" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} linked={linkedIds} targets={targetIds} />',
)

# 3) 连线层是条件挂载的，重新挂上时要把滚动位移补上，否则位置还在静态坐标
old = """  // 缩放 / 高度变化：重算可见窗口 + 重新应用滚动位移（否则 note 会被裁掉/错位）"""
new = """  // 连线层是按工具条件挂载的：重新挂载后要补上滚动位移，否则连线还在静态坐标（看不见）
  useEffect(() => {
    applyScroll(nowRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, links.length]);

  // 缩放 / 高度变化：重算可见窗口 + 重新应用滚动位移（否则 note 会被裁掉/错位）"""
assert old in s
s = s.replace(old, new)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield linked ids ok")
