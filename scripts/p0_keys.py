import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# 快捷键表
s = s.replace(
    "  const fileRef = useRef<HTMLInputElement>(null);",
    """  const fileRef = useRef<HTMLInputElement>(null);
  const shortcutsRef = useRef({
    undo: () => {},
    redo: () => {},
    save: () => {},
    openExport: () => {},
    reset: () => {},
  });""",
)

old_key = """      if ((e.ctrlKey || e.metaKey) && e.code === "KeyO") {
        e.preventDefault();
        fileRef.current?.click();
        return;
      }"""
new_key = """      if ((e.ctrlKey || e.metaKey) && e.code === "KeyO") {
        e.preventDefault();
        fileRef.current?.click();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        shortcutsRef.current.save();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyE") {
        e.preventDefault();
        shortcutsRef.current.openExport();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyN") {
        e.preventDefault();
        shortcutsRef.current.reset();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
        e.preventDefault();
        if (e.shiftKey) shortcutsRef.current.redo();
        else shortcutsRef.current.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyY") {
        e.preventDefault();
        shortcutsRef.current.redo();
        return;
      }"""
assert old_key in s
s = s.replace(old_key, new_key)

# 赋值（放在 return 之前，所有函数都已定义）
s = s.replace(
    '  return (\n    <div className="app">',
    """  shortcutsRef.current = {
    undo,
    redo,
    save: saveProjectNow,
    openExport: () => setDialog("export"),
    reset: resetProject,
  };

  return (
    <div className="app">""",
    1,
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("shortcuts wired")
