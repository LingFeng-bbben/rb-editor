import io

# ================= toEditor：导入 VO 方向 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
s = io.open(p, encoding="utf-8").read()
old = "      vo: n.voFlag === 2,"
new = "      vo: n.voFlag === 2,\n      voDir: n.voFlag === 2 ? n.position : undefined,"
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ================= rbffEncode：VO 音符 position 写方向 =================
p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.ts"
t = io.open(p2, encoding="utf-8").read()
old2 = "    const pos = n.random && !isSlide ? 0xffff : n.lane;"
new2 = """    // VO 音符的 position 是入场方向；随机音符写 0xFFFF
    const pos = n.vo && !isSlide ? (n.voDir ?? n.lane) : n.random && !isSlide ? 0xffff : n.lane;"""
assert old2 in t
t = t.replace(old2, new2)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("vo import/export ok")
