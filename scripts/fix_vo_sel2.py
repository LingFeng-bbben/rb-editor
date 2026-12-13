import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# 把 patchPlace 挪到 touch 之后
block = """  const patchPlace = useCallback(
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
  );
"""
assert block in s
s = s.replace(block, "", 1)

anchor = "  const selectNote = useCallback((id: string, additive: boolean) => {"
assert anchor in s
s = s.replace(anchor, block + "\n" + anchor, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("moved patchPlace")
