import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

old = """    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best: string | null = null;
    let bestD = 8;"""
new = """    const mx = clientX - rect.left;
    // 连线画在 scroll-y 层里（已经被 now 平移过），这里换回静态坐标再比距离
    const my = clientY - rect.top - nowRef.current * pxPerMs();
    let best: string | null = null;
    let bestD = 8;"""
assert old in s
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("link hover coords fixed")
