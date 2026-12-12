import io

# ---------- Toolbar：连线样式开关 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
    '  theme: "dark" | "light";\n  onTheme: () => void;',
    '  theme: "dark" | "light";\n  onTheme: () => void;\n  linkStyle: { straight: boolean; arrow: boolean };\n  onLinkStyle: (patch: Partial<{ straight: boolean; arrow: boolean }>) => void;',
)
s = s.replace("  theme,\n  onTheme,", "  theme,\n  onTheme,\n  linkStyle,\n  onLinkStyle,")
s = s.replace(
    """        <div onClick={onTheme}>
          <Check on={theme === "light"} label="亮色主题" />
        </div>""",
    """        <div onClick={onTheme}>
          <Check on={theme === "light"} label="亮色主题" />
        </div>
        <div onClick={() => onLinkStyle({ straight: !linkStyle.straight })}>
          <Check on={linkStyle.straight} label="反射连线用直线" />
        </div>
        <div onClick={() => onLinkStyle({ arrow: !linkStyle.arrow })}>
          <Check on={linkStyle.arrow} label="反射连线带箭头" />
        </div>""",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- App：主题挂到 DOM + Toolbar 传参 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p2, encoding="utf-8").read()
t = t.replace(
    "          theme={theme}\n          onTheme={toggleTheme}",
    "          theme={theme}\n          onTheme={toggleTheme}\n          linkStyle={linkStyle}\n          onLinkStyle={patchLinkStyle}",
)
t = t.replace(
    '  return (\n    <div className="app">',
    '  return (\n    <div className="app" data-theme={theme}>',
    1,
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- CSS：选中 / 提示 / 脏点 / 亮色主题 ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
c = io.open(p3, encoding="utf-8").read()
add = """
/* 选中态 */
.note--selected,
.long.note--selected {
  outline: 2px solid rgba(120, 210, 255, 0.95);
  outline-offset: 1px;
  filter: drop-shadow(0 0 6px rgba(90, 190, 255, 0.6));
}

/* 音符悬停提示 */
.note-tip {
  position: absolute;
  z-index: 40;
  padding: 3px 7px;
  border-radius: 6px;
  border: 1px solid rgba(120, 200, 255, 0.35);
  background: rgba(10, 16, 24, 0.92);
  color: #cfe6ff;
  font-size: 11px;
  font-family: var(--mono);
  pointer-events: none;
  white-space: nowrap;
}

/* 未保存小圆点 */
.menubar__dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-left: 6px;
  border-radius: 50%;
  background: #ffb54a;
  vertical-align: middle;
}

/* 亮色主题 */
.app[data-theme="light"] {
  --bg: #eef2f7;
  --panel: #ffffff;
  --panel-2: #f4f7fb;
  --line: rgba(20, 40, 70, 0.12);
  --text: #1b2635;
  --muted: #5c6c80;
  color: var(--text);
}
.app[data-theme="light"] .field__bg,
.app[data-theme="light"] .side,
.app[data-theme="light"] .wavecol {
  filter: invert(1) hue-rotate(180deg) brightness(1.08) contrast(0.92);
}
.app[data-theme="light"] .menubar,
.app[data-theme="light"] .tools,
.app[data-theme="light"] .transport--bar {
  background: #ffffff;
  color: var(--text);
}
"""
if ".note--selected" not in c:
    c = c.rstrip() + "\n" + add
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)
print("linkstyle ui + css + theme ok")
