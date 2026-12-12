import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "      const hitEvent = nearestBpm(bpmEvents, t, stepMs * 0.5);",
    "      // 8px 内的 BPM 线算命中（比按拍长更符合点击手感）\n      const hitEvent = nearestBpm(bpmEvents, t, 8 / pxPerMs());",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("bpm hit tolerance by px")
