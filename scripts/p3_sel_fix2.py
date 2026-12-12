import io

# ---------- SideTrack：NoteGlyph 也要 selected ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
    "  linked: Set<string>;\n  targets: Set<string>;\n}) {",
    "  linked: Set<string>;\n  targets: Set<string>;\n  selected: string[];\n}) {",
)
s = s.replace("  linked,\n  targets,\n})", "  linked,\n  targets,\n  selected,\n})")
s = s.replace(
    "<NoteGlyph key={n.id} n={n} judgeY={y0} linked={linked} targets={targets} />",
    "<NoteGlyph key={n.id} n={n} judgeY={y0} linked={linked} targets={targets} selected={selected} />",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- Playfield：fmtTime ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
t = io.open(p2, encoding="utf-8").read()
if "const fmtTime" not in t:
    t = t.replace(
        "type Hit = {",
        """function fmtTime(ms: number) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const f = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, "0")}.${String(f).padStart(3, "0")}`;
}

type Hit = {""",
    )
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- App：linkStyle state + 传参 ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
a = io.open(p3, encoding="utf-8").read()
a = a.replace(
    "  const [theme, setTheme]",
    """  const [linkStyle, setLinkStyle] = useState<{ straight: boolean; arrow: boolean }>({
    straight: false,
    arrow: true,
  });
  const patchLinkStyle = useCallback((patch: Partial<{ straight: boolean; arrow: boolean }>) => {
    setLinkStyle((prev) => ({ ...prev, ...patch }));
  }, []);
  const [theme, setTheme]""",
)
a = a.replace(
    "          onClearSelection={clearSelection}",
    "          onClearSelection={clearSelection}\n          linkStyle={linkStyle}\n          onLinkStyle={patchLinkStyle}",
)
io.open(p3, "w", encoding="utf-8", newline="\n").write(a)
print("fixes ok")
