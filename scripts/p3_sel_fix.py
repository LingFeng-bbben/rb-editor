import io

# ---------- 1) deleteSelected / clearSelection 定义提前 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

block = """  const selectNote = useCallback((id: string, additive: boolean) => {
    setSelected((prev) => {
      if (!additive) return prev.length === 1 && prev[0] === id ? prev : [id];
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }, []);
  const clearSelection = useCallback(() => setSelected((prev) => (prev.length ? [] : prev)), []);
  const deleteSelected = useCallback(() => {
    const ids = selectedRef.current;
    if (!ids.length) return;
    touch(`rmmany:${ids.join(",")}`);
    setNotes((prev) => prev.filter((n) => !ids.includes(n.id)));
    setLinks((prev) => prev.filter((l) => !ids.includes(l.from) && !ids.includes(l.to)));
    setChains((prev) =>
      prev.map((g) => g.filter((x) => !ids.includes(x))).filter((g) => g.length >= 2),
    );
    setSelected([]);
  }, [touch]);
"""
assert block in s
s = s.replace(block, "", 1)

# 插到 touch 定义之后（touch 是 useCallback，源码里紧跟 undo/redo 之前）
anchor = "  const undo = useCallback(() => {"
assert anchor in s
s = s.replace(anchor, block + "\n" + anchor, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- 2) MenuBar：dirty 小圆点 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\MenuBar.tsx"
m = io.open(p2, encoding="utf-8").read()
m = m.replace(
    "  songTitle?: string;",
    "  songTitle?: string;\n  dirty?: boolean;",
)
m = m.replace("  songTitle,", "  songTitle,\n  dirty,")
m = m.replace(
    "{songTitle && <span className=\"menubar__song\">{songTitle}</span>}",
    """{songTitle && (
        <span className="menubar__song">
          {songTitle}
          {dirty && <i className="menubar__dot" title="有未保存的修改" />}
        </span>
      )}""",
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(m)
print("menubar dirty ok")
