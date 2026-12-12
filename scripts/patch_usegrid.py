import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("  const { grid, bars } = useMemo(() => {")
end = s.index("  const bpmLines = useMemo(")
new = '''  const { lines: grid, bars } = useMemo(() => {
    if (!ready) return { lines: [], bars: [] };
    const margin = Math.max(1000, (win.to - win.from) * 0.6);
    return buildGrid({
      events: bpmEvents,
      quant,
      zoom,
      from: win.from - margin,
      to: win.to + margin,
      judgeY: judgeY - HEADER_H,
      pxPerMs: pxPerMs(),
      endTime: Math.max(endTime, duration, 1000),
    });
  }, [ready, quant, bpmEvents, endTime, duration, judgeY, zoom, win]);

'''
s = s[:start] + new + s[end:]

s = s.replace(
    'import type { BandAnalysis } from "../spectrum";',
    'import type { BandAnalysis } from "../spectrum";\nimport { buildGrid } from "../grid";',
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield uses buildGrid")
