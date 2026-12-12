import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'import { chartToNotes, chartLinks } from "./rb/toEditor";',
    'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";',
)

# 导入时把 chain 一起读出来
s = s.replace(
    """    setChains([]);
    setBpmEvents([""",
    """    setChains(chartChains(c));
    setBpmEvents([""",
)

# notes 上计算同侧同时押
s = s.replace(
    "  return (\n    <div className=\"app\">",
    """  // 同侧同时押（双压）→ 金色闪烁光环
  const viewNotes = useMemo(() => markSim(notes), [notes]);

  return (
    <div className=\"app\">""",
)

# Playfield 用带 sim 标记的列表
s = s.replace("          notes={notes}\n", "          notes={viewNotes}\n")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app ok", s.count("viewNotes"), s.count("chartChains(c)"))
