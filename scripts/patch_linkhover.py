import io

# ================= Playfield =================
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 去掉 showLinks / showJudge 依赖：连线只在反射工具时显示
s = s.replace(
    '${showLinks ? "" : " is-nolinks"}${showJudge ? "" : " is-nojudge"}',
    "",
)

# 2) 判定线去掉两段小字
old_judge = """        <div className="judge" style={{ top: judgeY }}>
          <span className="judge__label">判定线</span>
          <div className="judge__line" />
          <span className="judge__now" ref={judgeRef} style={{ left: GUTTER_X + GUTTER_W / 2 }}>
            00:00.000
          </span>
          <span className="judge__hint">音符到达这里发声</span>
        </div>"""
new_judge = """        <div className="judge" style={{ top: judgeY }}>
          <div className="judge__line" />
          <span className="judge__now" ref={judgeRef} style={{ left: GUTTER_X + GUTTER_W / 2 }}>
            00:00.000
          </span>
        </div>"""
assert old_judge in s
s = s.replace(old_judge, new_judge)

# 3) 悬停：音符（和右键删除同样的命中范围）或连线本身 → 变实线
anchor = "  const [pendingSource, setPendingSource] = useState<string | null>(null);"
hover_code = """  // 悬停变实线：命中范围和右键删除一致（都用 idAt 取到音符元素），另外允许直接指向连线
  const [hoverLinks, setHoverLinks] = useState<string[]>([]);
  const hoverKey = hoverLinks.join("|");

  const linkKey = (l: { from: string; to: string }) => `${l.from}-${l.to}`;

  const linkUnder = (clientX: number, clientY: number): string | null => {
    const el = fieldRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best: string | null = null;
    let bestD = 8;
    for (const l of links) {
      const a = point(l.from);
      const b = point(l.to);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2 - Math.min(46, Math.abs(a.x - b.x) * 0.12 + 18);
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const it = 1 - t;
        const x = it * it * a.x + 2 * it * t * cx + t * t * b.x;
        const y = it * it * a.y + 2 * it * t * cy + t * t * b.y;
        const d = Math.hypot(x - mx, y - my);
        if (d < bestD) {
          bestD = d;
          best = linkKey(l);
        }
      }
    }
    return best;
  };

  const syncHover = (e: React.MouseEvent) => {
    if (tool !== "reflect") {
      if (hoverLinks.length) setHoverLinks([]);
      return;
    }
    const id = idAt(e);
    const byNote = id
      ? links.filter((l) => l.from === id || l.to === id).map(linkKey)
      : [];
    const near = linkUnder(e.clientX, e.clientY);
    const next = byNote.length ? byNote : near ? [near] : [];
    const nextKey = next.join("|");
    if (nextKey !== hoverKey) setHoverLinks(next);
  };

""" + anchor
assert anchor in s
s = s.replace(anchor, hover_code, 1)

# onMouseMove 里调用（放在最前面，拖拽时不动）
s = s.replace(
    """  const onMouseMove = (e: React.MouseEvent) => {
    const y = e.clientY - fieldRef.current!.getBoundingClientRect().top;
""",
    """  const onMouseMove = (e: React.MouseEvent) => {
    const y = e.clientY - fieldRef.current!.getBoundingClientRect().top;
    syncHover(e);
""",
)

# 4) 只在反射工具时渲染连线层
s = s.replace(
    """        <div className="links-wrap scroll-y">""",
    """        {tool === "reflect" && (
        <div className="links-wrap scroll-y">""",
)
s = s.replace(
    """        </svg>
        </div>""",
    """        </svg>
        </div>
        )}""",
)

# 5) path class 加 is-solid
s = s.replace(
    """                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                  className="linkpath\"""",
    """                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                  className={`linkpath${hoverLinks.includes(linkKey(l)) ? " is-solid" : ""}`}""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield hover ok", s.count("is-solid"))
