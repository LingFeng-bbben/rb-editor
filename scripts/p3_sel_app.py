import io

# ================= App：选中态 + 批量删除 + dirty + 主题 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 选中集合 + 主题 + dirty
s = s.replace(
    "  const [tool, setTool] = useState<Tool>(\"note\");",
    """  const [tool, setTool] = useState<Tool>("note");
  // 选中态（多选，Delete 批量删除）
  const [selected, setSelected] = useState<string[]>([]);
  const selectedRef = useRef<string[]>([]);
  selectedRef.current = selected;
  // 未保存标记
  const [dirty, setDirty] = useState(false);
  // 主题
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    localStorage.getItem("rb-editor.theme") === "light" ? "light" : "dark",
  );
  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("rb-editor.theme", next);
      } catch {
        /* 忽略 */
      }
      return next;
    });
  }, []);""",
)

# 2) 编辑算脏
s = s.replace(
    "    lastTouchRef.current = { key, at: now };",
    "    lastTouchRef.current = { key, at: now };\n    setDirty(true);",
)

# 3) 选中/删除 API
s = s.replace(
    "  const addNote = useCallback(",
    """  const selectNote = useCallback((id: string, additive: boolean) => {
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
  const addNote = useCallback(""",
)

# 4) 删除单个音符时同步清理选中
s = s.replace(
    "    setNotes((prev) => prev.filter((n) => n.id !== id));",
    "    setNotes((prev) => prev.filter((n) => n.id !== id));\n    setSelected((prev) => prev.filter((x) => x !== id));",
)

# 5) 保存/新建/打开后清 dirty
s = s.replace(
    "    downloadBytes(bytes, `${songName()}.rbproj`);",
    "    downloadBytes(bytes, `${songName()}.rbproj`);\n    setDirty(false);",
)
s = s.replace(
    "    loadChart(chartsRef.current[difficultyRef.current]);\n    setWaveform(null);",
    "    loadChart(chartsRef.current[difficultyRef.current]);\n    setDirty(false);\n    setSelected([]);\n    setWaveform(null);",
)
s = s.replace(
    "      openDifficulty(difficultyRef.current);\n      pushNow(0);\n      await applyAudio(proj.audio);",
    "      openDifficulty(difficultyRef.current);\n      setDirty(false);\n      setSelected([]);\n      pushNow(0);\n      await applyAudio(proj.audio);",
)

# 6) 导入后清 dirty
s = s.replace(
    "      loadPackage(p, difficultyRef.current);\n      await applyAudio(p.bgm ?? null);",
    "      loadPackage(p, difficultyRef.current);\n      setDirty(false);\n      setSelected([]);\n      await applyAudio(p.bgm ?? null);",
)

# 7) Delete 键 + Esc 清选中
s = s.replace(
    """      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {""",
    """      if (e.code === "Delete" || e.code === "Backspace") {
        if (selectedRef.current.length) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (e.code === "Escape") {
        clearSelection();
        return;
      }
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {""",
)
s = s.replace(
    "  }, [playing, pause, play, pushNow]);",
    "  }, [playing, pause, play, pushNow, deleteSelected, clearSelection]);",
)

# 8) 关页面前提示
s = s.replace(
    "  // 全局禁用浏览器右键菜单（右键完全由编辑器自己处理）",
    """  // 有未保存修改时关页面提示
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // 全局禁用浏览器右键菜单（右键完全由编辑器自己处理）""",
)

# 9) 传给 Playfield / MenuBar / Toolbar
s = s.replace(
    "          notes={viewNotes}",
    "          notes={viewNotes}\n          selected={selected}\n          onSelect={selectNote}\n          onClearSelection={clearSelection}",
)
s = s.replace("songTitle={meta.info.title}", "songTitle={meta.info.title}\n        dirty={dirty}")
s = s.replace(
    "          onPlace={patchPlace}",
    "          onPlace={patchPlace}\n          theme={theme}\n          onTheme={toggleTheme}",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app selection/theme/dirty ok")
