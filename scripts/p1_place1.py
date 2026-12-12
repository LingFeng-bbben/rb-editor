import io

# ---------- mock.ts：MNote 加 fly ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\mock.ts"
s = io.open(p, encoding="utf-8").read()
if "fly?: number" not in s:
    s = s.replace(
        "  slideTo?: { lane: number; time: number };",
        "  /** 飞行时间（spawn → hit），新音符用工具设置，导出时写进 RBFF */\n  fly?: number;\n  slideTo?: { lane: number; time: number };",
    )
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- Toolbar：受控参数 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
t = io.open(p2, encoding="utf-8").read()

# props 类型
t = t.replace(
    "  onReshuffle: () => void;",
    "  onReshuffle: () => void;\n  place: Placement;\n  onPlace: (patch: Partial<Placement>) => void;",
)
t = t.replace("  onReshuffle,", "  onReshuffle,\n  place,\n  onPlace,")

# 类型定义
if "export interface Placement" not in t:
    t = t.replace(
        "export type Tool =",
        "export interface Placement {\n  /** 飞行时间 ms */\n  fly: number;\n  /** VO 入场（斜着下落） */\n  vo: boolean;\n  /** 随机轨道 */\n  random: boolean;\n}\n\nexport type Tool =",
    )

# 飞行时间输入
t = t.replace(
    """          <input defaultValue={2400} />""",
    """          <input
            type="number"
            step={100}
            value={place.fly}
            onChange={(e) => onPlace({ fly: Math.max(100, Math.round(Number(e.target.value) || 0)) })}
          />""",
)
t = t.replace(
    """          {[1800, 2400, 3000].map((v) => (
            <span key={v} className={`chip ${v === 2400 ? "is-on" : ""}`}>
              {v}
            </span>
          ))}""",
    """          {[1800, 2400, 3000].map((v) => (
            <span
              key={v}
              className={`chip ${v === place.fly ? "is-on" : ""}`}
              onClick={() => onPlace({ fly: v })}
            >
              {v}
            </span>
          ))}""",
)

# 随机轨道开关
t = t.replace(
    "  const [random, setRandom] = useState(true);\n",
    "",
)
t = t.replace(
    """        <div onClick={() => setRandom(!random)}>
          <Check on={random} label="随机轨道" hint="position = 0xFFFF，开局由客户端分配" />""",
    """        <div onClick={() => onPlace({ random: !place.random })}>
          <Check on={place.random} label="随机轨道" hint="position = 0xFFFF，开局由客户端分配" />""",
)

# 直落 / VO
t = t.replace(
    "  const [straight, setStraight] = useState(true);\n",
    "",
)
t = t.replace(
    """        <div className="chk-row" onClick={() => setStraight(!straight)}>
          <Check on={straight} label="直着下落（无 VO）" />""",
    """        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={!place.vo} label="直着下落（无 VO）" />""",
)
t = t.replace(
    """        <div className={`vo ${straight ? "is-dim" : ""}`}>""",
    """        <div className={`vo ${!place.vo ? "is-dim" : ""}`}>""",
)

io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("toolbar placement wired", t.count("place."))
