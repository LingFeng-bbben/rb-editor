import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

old = """  const patchPlace = useCallback((patch: Partial<Placement>) => {
    setPlace((prev) => ({ ...prev, ...patch }));
  }, []);"""
new = """  const patchPlace = useCallback(
    (patch: Partial<Placement>) => {
      setPlace((prev) => ({ ...prev, ...patch }));
      // 改「直着下落」时同时作用到选中的音符，方便批量把现有音符改成箭头
      if (patch.vo !== undefined && selectedRef.current.length) {
        const ids = selectedRef.current;
        touch(`vo:${ids.join(",")}`);
        setNotes((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, vo: patch.vo } : n)));
      }
    },
    [touch],
  );"""
assert old in s
s = s.replace(old, new)

# 选中单颗音符时，开关显示它的真实状态
s = s.replace(
    "  shortcutsRef.current = {",
    """  const selectedVo =
    selected.length === 1 ? notes.find((n) => n.id === selected[0])?.vo : undefined;
  const placeView = selectedVo === undefined ? place : { ...place, vo: selectedVo };

  shortcutsRef.current = {""",
)
s = s.replace("          place={place}\n", "          place={placeView}\n")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("selection-aware vo toggle")
