import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.ts"
s = io.open(p, encoding="utf-8").read()

old = """    // flags：0x10|0x04 常规，链加 0x08，plain 加 0x01
    w.u32((inChain ? 0x1c : 0x14) | (n.plain ? 0x01 : 0));"""
new = """    // flags：0x04 常规 + 0x10，链加 0x08，反射源加 0x20，plain 加 0x01
    // 官方谱里 0x20 = 有 reflectNote[]（Just Reflec 源），不写的话客户端不会把它当反射源
    let flags = 0x14;
    if (inChain) flags |= 0x08;
    if (reflect.length) flags |= 0x20;
    if (n.plain) flags |= 0x01;
    w.u32(flags);"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("reflect source flag wired")
