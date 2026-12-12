import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p, encoding="utf-8").read()

# 1) refs：pkgRef / durationRef
old_ref = "  const projRef = useRef<HTMLInputElement>(null);"
new_ref = """  const projRef = useRef<HTMLInputElement>(null);
  const pkgRef = useRef<RbPackage | null>(null);
  pkgRef.current = pkg;
  const durationRef = useRef(0);
  durationRef.current = duration;"""
assert old_ref in t
t = t.replace(old_ref, new_ref, 1)

# 2) 导入：同步 meta + 复用 applyAudio（按首个 if (p.bgm) 块起止替换）
start = t.index("      setPkg(p);")
end = t.index("    } catch (err) {", start)
new_block = """      setPkg(p);
      setMeta({
        info: p.info,
        cover: p.cover ?? null,
        coverUrl: p.cover ? URL.createObjectURL(new Blob([p.cover as unknown as BlobPart])) : null,
      });
      audioBytesRef.current = p.bgm ?? null;
      loadPackage(p, difficultyRef.current);
      await applyAudio(p.bgm ?? null);
"""
t = t[:start] + new_block + t[end:]

io.open(p, "w", encoding="utf-8", newline="\n").write(t)
print("import block + refs ok")
