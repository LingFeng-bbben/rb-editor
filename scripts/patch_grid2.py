import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("      if (segStart < to && segEnd > from) {")
end = s.index("      if (segEnd === Number.POSITIVE_INFINITY) break;")
new = '''      if (segStart < to && segEnd > from) {
        // 全局拍号对齐：k 取 step 的整数倍，只在本段范围内出现
        const k0 = Math.max(beatAt, Math.ceil((beatAt - 1e-9) / step) * step);
        for (let k = k0; ; k += step) {
          const t = segStart + (k - beatAt) * beatMs;
          if (t > segEnd || t > to) break;
          if (t < from) continue;
          const y = yFor(t, judgeY - HEADER_H, 0);
          const isBar = Math.abs(k / 4 - Math.round(k / 4)) < 1e-6;
          const isBeat = Math.abs(k - Math.round(k)) < 1e-6;
          g.push({ y, kind: isBar ? "bar" : isBeat ? "beat" : "sub", key: `s${i}-${Math.round(k * 1000)}` });
          if (isBar && k / 4 > lastBar + 0.5) {
            lastBar = k / 4;
            b.push({ y, num: Math.round(k / 4) + 1 });
          }
        }
      }

'''
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("grid loop ok")
