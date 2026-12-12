import io

# ---------- App：Ctrl+C / Ctrl+V ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'import { toggleSelection, withoutIds, withoutIdsInGroups } from "./selection";',
    'import { toggleSelection, withoutIds, withoutIdsInGroups } from "./selection";\nimport { copyNotes, pasteNotes, type Clip } from "./clipboard";',
)

# 剪贴板 ref + 操作
s = s.replace(
    "  const selectNote = useCallback((id: string, additive: boolean) => {",
    """  const clipRef = useRef<Clip | null>(null);

  const copySelection = useCallback(() => {
    const clip = copyNotes(chartRef.current.notes, selectedRef.current, chartRef.current.links, chartRef.current.chains);
    if (!clip) return;
    clipRef.current = clip;
  }, []);

  const pasteClipboard = useCallback(() => {
    const clip = clipRef.current;
    if (!clip) return;
    const base = Math.round(nowRef.current);
    const stamp = Date.now().toString(36);
    const out = pasteNotes(clip, base, (i) => `v${stamp}${i}`);
    touch(`paste:${stamp}`);
    setNotes((prev) => [...prev, ...out.notes]);
    setLinks((prev) => [...prev, ...out.links]);
    setChains((prev) => [...prev, ...out.chains.filter((g) => g.length >= 2)]);
    setSelected(out.notes.map((n) => n.id));
  }, [touch]);

  const selectNote = useCallback((id: string, additive: boolean) => {""",
)

# 快捷键
s = s.replace(
    """      if (e.code === "Delete" || e.code === "Backspace") {""",
    """      if ((e.ctrlKey || e.metaKey) && e.code === "KeyC") {
        copySelection();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyV") {
        e.preventDefault();
        pasteClipboard();
        return;
      }
      if (e.code === "Delete" || e.code === "Backspace") {""",
)
s = s.replace(
    "  }, [playing, pause, play, pushNow, deleteSelected, clearSelection]);",
    "  }, [playing, pause, play, pushNow, deleteSelected, clearSelection, copySelection, pasteClipboard]);",
)

# 菜单项
s = s.replace(
    '      if (c === "undo") {',
    """      if (c === "copy") {
        copySelection();
        return;
      }
      if (c === "paste") {
        pasteClipboard();
        return;
      }
      if (c === "undo") {""",
)
s = s.replace(
    "    [undo, redo],",
    "    [undo, redo, copySelection, pasteClipboard],",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- MenuBar：命令 + 菜单项 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\MenuBar.tsx"
t = io.open(p2, encoding="utf-8").read()
t = t.replace('  | "undo"\n  | "redo"', '  | "undo"\n  | "redo"\n  | "copy"\n  | "paste"')
t = t.replace(
    '{ cmd: "undo", label: "撤销", hint: "Ctrl+Z" },',
    '{ cmd: "copy", label: "复制", hint: "Ctrl+C" },\n    { cmd: "paste", label: "粘贴到播放头", hint: "Ctrl+V" },\n    { cmd: "undo", label: "撤销", hint: "Ctrl+Z" },',
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("copy/paste wired")
