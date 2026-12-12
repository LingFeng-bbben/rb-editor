import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "  chains: string[][];",
    "  chains: string[][];\n  range: { from: number; to: number };",
)
s = s.replace("  chains,\n  now,", "  chains,\n  range,\n  now,")
s = s.replace("  chains,\n}: {", "  chains,\n  range,\n}: {")

# 池化：只渲染可见窗口内的音符
s = s.replace(
    "  const mine = notes.filter((n) => n.side === side);",
    """  const mine = notes.filter(
    (n) =>
      n.side === side &&
      n.time >= range.from &&
      n.time <= range.to &&
      (n.kind !== "long" || n.time + (n.longTime ?? 0) >= range.from),
  );""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("sidetrack range ok", "range.from" in s)
