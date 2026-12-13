import io

# ---------- 编码：position 一律是轨道（官方 VO 音符的 position 也是 0–6） ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.ts"
s = io.open(p, encoding="utf-8").read()
old = """    // 直落音符（vo）position = 轨道；VO 音符 position = 入场方向；随机音符 0xFFFF
    const pos = isSlide
      ? n.lane
      : n.vo
        ? n.lane
        : n.random
          ? 0xffff
          : (n.voDir ?? n.lane);"""
new = """    // position 一律是轨道（官方 voFlag=2 的音符 position 也是 0–6）；随机音符写 0xFFFF
    const pos = isSlide ? n.lane : n.random ? 0xffff : n.lane;"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- 导入：不再把 position 当方向 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
t = io.open(p2, encoding="utf-8").read()
t = t.replace("      voDir: n.voFlag === 2 ? n.position : undefined,\n", "")
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- 放置：直落 = voFlag 2；轨道用点击位置 / 随机避让 ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
c = io.open(p3, encoding="utf-8").read()
old3 = """      // 直落音符：position = 轨道；VO 音符：position = 入场方向
      const lane = place.vo
        ? place.random
          ? pickFreeLane(notes, hit.side, t)
          : hit.lane
        : place.voDir;"""
new3 = """      // 轨道：随机时挑空旷的一列，否则用点击位置
      const lane = place.random ? pickFreeLane(notes, hit.side, t) : hit.lane;"""
assert old3 in c
c = c.replace(old3, new3)
c = c.replace(
    "        random: place.vo ? place.random : false,\n        vo: place.vo,\n        voDir: place.vo ? undefined : place.voDir,",
    "        random: place.random,\n        vo: place.vo,",
)
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)

# ---------- Toolbar：去掉「入场方向」区块（客户端按 position=轨道 处理） ----------
p4 = r"E:\RBDX_2.1.0\rb-editor\src\components\Toolbar.tsx"
d = io.open(p4, encoding="utf-8").read()
start = d.index('        <div className={`vo ')
end = d.index("      </section>", start)
d = d[:start] + """        <p className="hint">勾选 = voFlag 2（箭头贴图）；客户端对两者都按轨道直落显示</p>
""" + d[end:]
io.open(p4, "w", encoding="utf-8", newline="\n").write(d)
print("vo model simplified")
