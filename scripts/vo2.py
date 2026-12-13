import io

# ================= Toolbar：VO 方向真正可选 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "export interface Placement {\n  /** 飞行时间 ms */\n  fly: number;\n  /** VO 入场（斜着下落） */\n  vo: boolean;\n  /** 随机轨道 */\n  random: boolean;\n}",
    "export interface Placement {\n  /** 飞行时间 ms */\n  fly: number;\n  /** VO 入场（斜着下落） */\n  vo: boolean;\n  /** VO 入场方向 0–6 */\n  voDir: number;\n  /** 随机轨道 */\n  random: boolean;\n}",
)

old_vo = """          <div className="chips chips--tight">
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <span key={d} className={`chip chip--sq ${d === 3 ? "is-on" : ""}`}>
                {d}
              </span>
            ))}
          </div>"""
new_vo = """          <div className="chips chips--tight">
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <span
                key={d}
                className={`chip chip--sq ${d === place.voDir ? "is-on" : ""}`}
                onClick={() => onPlace({ voDir: d })}
              >
                {d}
              </span>
            ))}
          </div>"""
assert old_vo in s
s = s.replace(old_vo, new_vo)

# 打开 VO 时提示方向会写进 position
s = s.replace(
    '        <p className="hint">VO 每局方向固定，斜着入场；直落时 voFlag = 0</p>',
    '        <p className="hint">VO 音符的 position 存的是入场方向（0–6），导出时 voFlag = 2</p>',
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ================= App：Placement 带 voDir =================
p2 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p2, encoding="utf-8").read()
t = t.replace(
    'const [place, setPlace] = useState<Placement>({ fly: 2400, vo: false, random: true });',
    'const [place, setPlace] = useState<Placement>({ fly: 2400, vo: false, voDir: 3, random: true });',
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ================= Playfield：props 类型 =================
p3 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
c = io.open(p3, encoding="utf-8").read()
c = c.replace(
    "  place: { fly: number; vo: boolean; random: boolean };",
    "  place: { fly: number; vo: boolean; voDir: number; random: boolean };",
)
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)
print("voDir wired to toolbar/app")
