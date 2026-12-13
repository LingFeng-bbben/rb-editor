import io

# ---------- mock.ts：plain 字段 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\mock.ts"
s = io.open(p, encoding="utf-8").read()
if "plain?" not in s:
    s = s.replace(
        "  voDir?: number;",
        "  voDir?: number;\n  /** flags 的 0x01 位：客户端用普通圆贴图、不走箭头 */\n  plain?: boolean;",
    )
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- 导入 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\toEditor.ts"
t = io.open(p2, encoding="utf-8").read()
t = t.replace(
    "      vo: n.voFlag === 2,",
    "      vo: n.voFlag === 2,\n      plain: (n.flags & 0x01) !== 0,",
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- 导出：写回 0x01 ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.ts"
c = io.open(p3, encoding="utf-8").read()
old = "    w.u32(inChain ? 0x1c : 0x14); // flags：照抄参考实现（0x10|0x04），链再加 0x08"
new = "    // flags：0x10|0x04 常规，链加 0x08，plain 加 0x01\n    w.u32((inChain ? 0x1c : 0x14) | (n.plain ? 0x01 : 0));"
assert old in c
c = c.replace(old, new)
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)

# ---------- SideTrack：加 class ----------
p4 = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
d = io.open(p4, encoding="utf-8").read()
d = d.replace(
    '    linked.has(n.id) ? "note--linked" : "",',
    '    n.plain ? "note--plain" : "",\n    linked.has(n.id) ? "note--linked" : "",',
)
io.open(p4, "w", encoding="utf-8", newline="\n").write(d)
print("plain wired")
