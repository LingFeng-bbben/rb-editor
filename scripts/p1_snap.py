import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 用局部 BPM 的吸附
old = """  // 当前 BPM（用于吸附）
  const currentBpm = bpmEvents[0]?.bpm || 150;
  const snapMs = (60000 / currentBpm) * (4 / quant);
  const snap = (t: number) => Math.round(t / snapMs) * snapMs;"""
new = """  // 当前 BPM（用于吸附）：按点击位置所在 BPM 段算
  const currentBpm = bpmAt(bpmEvents, nowRef.current);
  const snapMs = snapStepMs(bpmEvents, nowRef.current, quant);
  const snap = (t: number) => snapTime(bpmEvents, t, quant);"""
assert old in s
s = s.replace(old, new)

if 'from "../snap"' not in s:
    s = s.replace('import { buildGrid } from "../grid";', 'import { buildGrid } from "../grid";\nimport { bpmAt, snapStepMs, snapTime } from "../snap";')

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("local bpm snap wired")
