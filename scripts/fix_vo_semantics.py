import io

# ============ Toolbar：开关与内部标记对齐（勾选 = voFlag 2） ============
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
s = io.open(p, encoding="utf-8").read()

old = """        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={!place.vo} label="直着下落（无 VO）" />"""
new = """        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={place.vo} label="直着下落（voFlag = 2）" />"""
assert old in s
s = s.replace(old, new)

s = s.replace(
    '        <div className={`vo ${!place.vo ? "is-dim" : ""}`}>',
    '        <div className={`vo ${place.vo ? "is-dim" : ""}`}>',
)
s = s.replace(
    '        <p className="hint">VO 音符的 position 存的是入场方向（0–6），导出时 voFlag = 2</p>',
    '        <p className="hint">直落 = voFlag 2（箭头贴图）；不勾选时 position 存入场方向 0–6（voFlag 0）</p>',
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ============ Playfield：直落音符用点击轨道，VO 用方向 ============
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
t = io.open(p2, encoding="utf-8").read()

old2 = """      // 随机轨：挑一条没被长按/音符占用的轨道；VO 音符的 position 存的是方向
      const lane = place.vo
        ? place.voDir
        : place.random
          ? pickFreeLane(notes, hit.side, t)
          : hit.lane;"""
new2 = """      // 直落音符：position = 轨道；VO 音符：position = 入场方向
      const lane = place.vo
        ? place.random
          ? pickFreeLane(notes, hit.side, t)
          : hit.lane
        : place.voDir;"""
assert old2 in t
t = t.replace(old2, new2)

t = t.replace(
    "        random: place.vo ? false : place.random,\n        vo: place.vo,\n        voDir: place.vo ? place.voDir : undefined,",
    "        random: place.vo ? place.random : false,\n        vo: place.vo,\n        voDir: place.vo ? undefined : place.voDir,",
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ============ 编码：vo 音符 position 用轨道，非 vo 用方向 ============
p3 = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.ts"
c = io.open(p3, encoding="utf-8").read()
old3 = """    // VO 音符的 position 是入场方向；随机音符写 0xFFFF
    const pos = n.vo && !isSlide ? (n.voDir ?? n.lane) : n.random && !isSlide ? 0xffff : n.lane;"""
new3 = """    // 直落音符（vo）position = 轨道；VO 音符 position = 入场方向；随机音符 0xFFFF
    const pos = isSlide
      ? n.lane
      : n.vo
        ? n.lane
        : n.random
          ? 0xffff
          : (n.voDir ?? n.lane);"""
assert old3 in c
c = c.replace(old3, new3)
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)
print("vo semantics aligned")
