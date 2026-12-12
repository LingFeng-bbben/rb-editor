import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 预览点 state
s = s.replace(
    "  const [pendingSource, setPendingSource] = useState<string | null>(null);",
    "  const [pendingSource, setPendingSource] = useState<string | null>(null);\n  const [pendingPos, setPendingPos] = useState<{ x: number; y: number } | null>(null);",
)

# 2) mousemove 时更新预览点
s = s.replace(
    """  const onMouseMove = (e: React.MouseEvent) => {
    const y = e.clientY - fieldRef.current!.getBoundingClientRect().top;
    syncHover(e);
""",
    """  const onMouseMove = (e: React.MouseEvent) => {
    const rect = fieldRef.current!.getBoundingClientRect();
    const y = e.clientY - rect.top;
    syncHover(e);

    // 反射：选好源之后，连线跟着鼠标走
    if (tool === "reflect" && pendingSource) {
      setPendingPos({ x: e.clientX - rect.left, y: y - nowRef.current * pxPerMs() });
    }
""",
)

# 3) 右键：有等待源时先取消
s = s.replace(
    """    // 反射工具：只删当前亮起的连线，绝不删音符
    if (tool === "reflect") {""",
    """    // 反射工具：正在连线时，右键优先取消
    if (tool === "reflect" && pendingSource) {
      setPendingSource(null);
      setPendingPos(null);
      return;
    }
    // 反射工具：只删当前亮起的连线，绝不删音符
    if (tool === "reflect") {""",
)

# 4) 完成连线后清掉预览点
s = s.replace(
    """      onAddLink(fromId, toId);
      setPendingSource(null);""",
    """      onAddLink(fromId, toId);
      setPendingSource(null);
      setPendingPos(null);""",
)

# 5) 鼠标离开场地时收起预览
s = s.replace(
    "        onMouseLeave={() => dragRef.current && finishDrag()}",
    """        onMouseLeave={() => {
          if (dragRef.current) finishDrag();
          setPendingPos(null);
        }}""",
)

# 6) 渲染预览线（在连线层里）
old = """            {links.map((l) => {"""
new = """            {pendingSource && pendingPos && (() => {
              const a = point(pendingSource);
              const mx = (a.x + pendingPos.x) / 2;
              const my =
                (a.y + pendingPos.y) / 2 -
                Math.min(46, Math.abs(a.x - pendingPos.x) * 0.12 + 18);
              return (
                <path
                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${pendingPos.x} ${pendingPos.y}`}
                  className="linkpath linkpath--preview"
                  markerEnd="url(#rb-arrow)"
                />
              );
            })()}
            {links.map((l) => {"""
assert old in s
s = s.replace(old, new)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("preview line ok")
