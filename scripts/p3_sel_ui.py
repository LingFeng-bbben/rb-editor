import io

# ================= Toolbar：主题开关 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
    "  place: Placement;\n  onPlace: (patch: Partial<Placement>) => void;",
    "  place: Placement;\n  onPlace: (patch: Partial<Placement>) => void;\n  theme: \"dark\" | \"light\";\n  onTheme: () => void;",
)
s = s.replace("  place,\n  onPlace,", "  place,\n  onPlace,\n  theme,\n  onTheme,")

old = """        <div onClick={() => onHitSound(!hitSound)}>
          <Check on={hitSound} label="判定线打击音" />
        </div>"""
new = """        <div onClick={() => onHitSound(!hitSound)}>
          <Check on={hitSound} label="判定线打击音" />
        </div>
        <div onClick={onTheme}>
          <Check on={theme === "light"} label="亮色主题" />
        </div>"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ================= Playfield：选中 / 提示 / 连线样式 =================
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
t = io.open(p2, encoding="utf-8").read()

# props
t = t.replace(
    "  place: { fly: number; vo: boolean; random: boolean };",
    """  place: { fly: number; vo: boolean; random: boolean };
  selected: string[];
  onSelect: (id: string, additive: boolean) => void;
  onClearSelection: () => void;
  linkStyle: { straight: boolean; arrow: boolean };
  onLinkStyle: (patch: Partial<{ straight: boolean; arrow: boolean }>) => void;""",
)
t = t.replace(
    "  place,",
    "  place,\n  selected,\n  onSelect,\n  onClearSelection,\n  linkStyle,\n  onLinkStyle,",
    1,
)

# 选中集合传给两侧
t = t.replace(
    "linked={linkedIds} targets={targetIds} />",
    "linked={linkedIds} targets={targetIds} selected={selected} />",
)

# 点击音符 → 选中（note 工具）；点空白清空选中
t = t.replace(
    """    if (tool === "note") {
      if (id) return; // 点到已有音符就不新建""",
    """    if (tool === "note") {
      if (id) {
        onSelect(id, e.shiftKey);
        return; // 点到已有音符：选中，不新建
      }
      onClearSelection();""",
)

# 悬停提示 & 连线样式
t = t.replace(
    "  const [hoverLinks, setHoverLinks] = useState<string[]>([]);",
    "  const [hoverLinks, setHoverLinks] = useState<string[]>([]);\n  const [hoverTip, setHoverTip] = useState<{ x: number; y: number; text: string } | null>(null);",
)

t = t.replace(
    """  const syncHover = (e: React.MouseEvent) => {""",
    """  const syncTip = (e: React.MouseEvent) => {
    const n = noteById.get(idAt(e) ?? "");
    if (!n) {
      if (hoverTip) setHoverTip(null);
      return;
    }
    const el = fieldRef.current!;
    const rect = el.getBoundingClientRect();
    const text = `${n.side === "red" ? "1P" : "2P"} 轨道 ${n.lane + 1} · ${fmtTime(n.time)}${
      n.kind === "long" ? " · 长按 " + Math.round(n.longTime ?? 0) + "ms" : ""
    }${n.kind === "slide" ? " · slide" : ""}${n.top ? " · 上排" : ""}${n.random ? " · 随机" : ""}`;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (!hoverTip || hoverTip.text !== text || Math.abs(hoverTip.x - x) > 6 || Math.abs(hoverTip.y - y) > 6) {
      setHoverTip({ x, y, text });
    }
  };

  const syncHover = (e: React.MouseEvent) => {""",
)

t = t.replace(
    "    syncHover(e);\n",
    "    syncHover(e);\n    syncTip(e);\n",
    1,
)

# 提示渲染 + 选中样式
t = t.replace(
    """        {bandRect && (""",
    """        {hoverTip && (
          <div className="note-tip" style={{ left: hoverTip.x + 14, top: hoverTip.y + 16 }}>
            {hoverTip.text}
          </div>
        )}

        {bandRect && (""",
)

# 连线：直线 / 箭头开关
t = t.replace(
    """                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}""",
    """                  d={
                    linkStyle.straight
                      ? `M ${a.x} ${a.y} L ${b.x} ${b.y}`
                      : `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`
                  }""",
)
t = t.replace(
    """                  markerEnd="url(#rb-arrow)"
                />""",
    """                  markerEnd={linkStyle.arrow ? "url(#rb-arrow)" : undefined}
                />""",
)

io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ================= SideTrack：选中高亮 =================
p3 = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
c = io.open(p3, encoding="utf-8").read()
c = c.replace(
    "  linked: Set<string>;\n  targets: Set<string>;",
    "  linked: Set<string>;\n  targets: Set<string>;\n  selected: string[];",
)
c = c.replace("  linked,\n  targets,", "  linked,\n  targets,\n  selected,")
c = c.replace(
    "    linked.has(n.id) ? \"note--linked\" : \"\",",
    "    linked.has(n.id) ? \"note--linked\" : \"\",\n    selected.includes(n.id) ? \"note--selected\" : \"\",",
)
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)
print("toolbar theme + playfield selection/tip + sidetrack ok")
