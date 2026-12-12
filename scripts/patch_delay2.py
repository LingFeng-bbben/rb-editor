import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# props 增加 delay / onDelayChange
old_props = '  onTogglePlay: () => void;'
assert old_props in s, "props block"
s = s.replace(
    old_props,
    """  onTogglePlay: () => void;
  /** 谱面延迟（ms），正值 = 谱面相对音频推后 */
  delay: number;
  onDelayChange: (v: number) => void;""",
    1,
)

old_destructure = "  onTogglePlay,"
assert old_destructure in s
s = s.replace(old_destructure, "  onTogglePlay,\n  delay,\n  onDelayChange,", 1)

# 波形按 delay 偏移（波形是音频的时间轴）
s = s.replace(
    "    const bTop = ((now + lead + base / px) / durMs) * buckets;",
    "    const bTop = ((now + lead + delay + base / px) / durMs) * buckets;",
)
s = s.replace(
    "    const bBot = ((now + lead + (base - H) / px) / durMs) * buckets;",
    "    const bBot = ((now + lead + delay + (base - H) / px) / durMs) * buckets;",
)

# 传输条上加延迟控件
old_bar = """        <span className="transport__time">{fmt(duration)}</span>"""
new_bar = """        <span className="transport__time">{fmt(duration)}</span>
        <label className="transport__delay" title="谱面相对音频的偏移，只是编辑器设置，不会写进谱面">
          延迟
          <input
            type="number"
            step={10}
            value={delay}
            onChange={(e) => onDelayChange(Number(e.target.value))}
          />
          ms
        </label>"""
assert old_bar in s
s = s.replace(old_bar, new_bar)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield delay ok")
