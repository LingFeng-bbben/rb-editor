import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# ---------- 1) 编辑操作全部记历史 ----------
s = s.replace(
    'const addNote = useCallback((n: MNote) => setNotes((prev) => [...prev, n]), []);',
    'const addNote = useCallback(\n    (n: MNote) => {\n      touch(`add:${n.id}`);\n      setNotes((prev) => [...prev, n]);\n    },\n    [touch],\n  );',
)
s = s.replace(
    """  const updateNote = useCallback(
    (id: string, patch: Partial<MNote>) =>
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n))),
    [],
  );""",
    """  const updateNote = useCallback(
    (id: string, patch: Partial<MNote>) => {
      touch(`upd:${id}`, false); // 拖动时合并成一步
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
    },
    [touch],
  );""",
)
s = s.replace(
    """  const removeNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));""",
    """  const removeNote = useCallback((id: string) => {
    touch(`rm:${id}`);
    setNotes((prev) => prev.filter((n) => n.id !== id));""",
)
s = s.replace(
    """    setChains((prev) => prev.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2));
  }, []);""",
    """    setChains((prev) => prev.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2));
  }, [touch]);""",
)
s = s.replace(
    """  const addBpm = useCallback(
    (time: number, value: number) =>
      setBpmEvents((prev) =>""",
    """  const addBpm = useCallback(
    (time: number, value: number) => {
      touch(`bpm:${time}`);
      setBpmEvents((prev) =>""",
)
s = s.replace(
    """        [...prev.filter((b) => Math.abs(b.time - time) > 1), { time, bpm: value }].sort(
          (a, b) => a.time - b.time,
        ),
      ),
    [],
  );""",
    """        [...prev.filter((b) => Math.abs(b.time - time) > 1), { time, bpm: value }].sort(
          (a, b) => a.time - b.time,
        ),
      );
    },
    [touch],
  );""",
)
s = s.replace(
    """  const addLink = useCallback(
    (from: string, to: string) =>
      setLinks((prev) =>
        prev.some((l) => l.from === from && l.to === to) ? prev : [...prev, { from, to }],
      ),
    [],
  );""",
    """  const addLink = useCallback(
    (from: string, to: string) => {
      touch(`link:${from}:${to}`);
      setLinks((prev) =>
        prev.some((l) => l.from === from && l.to === to) ? prev : [...prev, { from, to }],
      );
    },
    [touch],
  );""",
)
s = s.replace(
    """  const onAddChain = useCallback((group: string[]) => setChains((prev) => [...prev, group]), []);""",
    """  const onAddChain = useCallback(
    (group: string[]) => {
      touch(`chain:${group.join(",")}`);
      setChains((prev) => [...prev, group]);
    },
    [touch],
  );""",
)
s = s.replace(
    """  const onRemoveChain = useCallback(
    (index: number) => setChains((prev) => prev.filter((_, i) => i !== index)),
    [],
  );""",
    """  const onRemoveChain = useCallback(
    (index: number) => {
      touch(`rmchain:${index}`);
      setChains((prev) => prev.filter((_, i) => i !== index));
    },
    [touch],
  );""",
)

# ---------- 2) removeLinks 记历史 ----------
s = s.replace(
    """  const removeLinks = useCallback((keys: string[]) => {
    if (!keys.length) return;
    setLinks((prev) => prev.filter((l) => !keys.includes(`${l.from}-${l.to}`)));
  }, []);""",
    """  const removeLinks = useCallback(
    (keys: string[]) => {
      if (!keys.length) return;
      touch(`rmlink:${keys.join(",")}`);
      setLinks((prev) => prev.filter((l) => !keys.includes(`${l.from}-${l.to}`)));
    },
    [touch],
  );""",
)

# ---------- 3) onCommand：保存/打开工程、撤销重做 ----------
old_cmd = """  const onCommand = useCallback((c: Command) => {
    if (c === "import") {
      fileRef.current?.click();
      return;
    }
    if (c === "song" || c === "cover" || c === "preview" || c === "export") setDialog(c);
  }, []);"""
new_cmd = """  const onCommand = useCallback(
    (c: Command) => {
      if (c === "import") {
        fileRef.current?.click();
        return;
      }
      if (c === "open") {
        projRef.current?.click();
        return;
      }
      if (c === "save") {
        saveProjectNow();
        return;
      }
      if (c === "new") {
        resetProject();
        return;
      }
      if (c === "undo") {
        undo();
        return;
      }
      if (c === "redo") {
        redo();
        return;
      }
      if (c === "song" || c === "cover" || c === "preview" || c === "export") setDialog(c);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [undo, redo],
  );"""
assert old_cmd in s
s = s.replace(old_cmd, new_cmd)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app edit wiring ok")
