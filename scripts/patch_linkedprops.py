import io

# ---------------- SideTrack：连线状态改为由 props 驱动 ----------------
p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'const LINKED = new Set(LINKS.flatMap((l) => [l.from, l.to]));\n',
    "",
)

s = s.replace(
    "function NoteGlyph({ n, judgeY }: { n: MNote; judgeY: number }) {",
    "function NoteGlyph({\n  n,\n  judgeY,\n  linked,\n  targets,\n}: {\n  n: MNote;\n  judgeY: number;\n  linked: Set<string>;\n  targets: Set<string>;\n}) {",
)

s = s.replace(
    """    n.top ? "note--top" : n.target ? "note--target" : "",""",
    """    n.top ? "note--top" : targets.has(n.id) ? "note--target" : "",""",
)
s = s.replace(
    """    LINKED.has(n.id) ? "note--linked" : "",""",
    """    linked.has(n.id) ? "note--linked" : "",""",
)

# 组件 props
s = s.replace(
    """  chains: string[][];
  range: { from: number; to: number };""",
    """  chains: string[][];
  range: { from: number; to: number };
  linked: Set<string>;
  targets: Set<string>;""",
)
s = s.replace(
    """  chains,
  range,""",
    """  chains,
  range,
  linked,
  targets,""",
    1,
)

# 渲染时传下去
s = s.replace("<NoteGlyph key={n.id} n={n} judgeY={y0} />", "<NoteGlyph key={n.id} n={n} judgeY={y0} linked={linked} targets={targets} />")
if "<NoteGlyph key={n.id} n={n} judgeY={y0} linked=" not in s:
    s = s.replace("<NoteGlyph n={n} judgeY={y0} />", "<NoteGlyph n={n} judgeY={y0} linked={linked} targets={targets} />")

# 清理未用的 LINKS 引用（保留 MNote 类型导入）
s = s.replace('import { LINKS, type MNote } from "../mock";', 'import type { MNote } from "../mock";')

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("sidetrack linked props ok", s.count("linked={linked}"))
