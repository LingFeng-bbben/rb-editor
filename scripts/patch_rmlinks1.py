import io

# ---------------- App ----------------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 删除连线的回调
anchor = "  const makeSlide = useCallback("
add = """  /** 删除指定连线（键为 "from-to"） */
  const removeLinks = useCallback((keys: string[]) => {
    if (!keys.length) return;
    setLinks((prev) => prev.filter((l) => !keys.includes(`${l.from}-${l.to}`)));
  }, []);

"""
assert anchor in s
s = s.replace(anchor, add + anchor, 1)

# 2) 全局禁用浏览器右键菜单
s = s.replace(
    "  return (\n    <div className=\"app\">",
    """  // 全局禁用浏览器右键菜单（右键完全由编辑器自己处理）
  useEffect(() => {
    const block = (e: MouseEvent) => e.preventDefault();
    window.addEventListener("contextmenu", block);
    return () => window.removeEventListener("contextmenu", block);
  }, []);

  return (
    <div className="app">""",
)

# 3) 传给 Playfield
s = s.replace("          onAddLink={addLink}", "          onAddLink={addLink}\n          onRemoveLinks={removeLinks}")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app removeLinks ok", s.count("onRemoveLinks"))
