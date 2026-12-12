import io

# ---------- grid.ts：小节号 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\grid.ts"
s = io.open(p, encoding="utf-8").read()
s = s.rstrip() + '''

/** 某个时间点在第几小节（从第一个 BPM 事件起算，4 拍一小节） */
export function barAt(events: { time: number; bpm: number }[], time: number): number {
  const evs = (events.length ? [...events] : [{ time: 0, bpm: 175 }]).sort((a, b) => a.time - b.time);
  const origin = evs[0].time;
  let beats = 0;
  for (let i = 0; i < evs.length; i++) {
    const segStart = i === 0 ? origin : evs[i].time;
    const segEnd = i + 1 < evs.length ? evs[i + 1].time : Number.POSITIVE_INFINITY;
    const beatMs = 60000 / (evs[i].bpm > 0 ? evs[i].bpm : 120);
    if (time <= segStart) break;
    const end = Math.min(time, segEnd);
    beats += (end - segStart) / beatMs;
    if (time <= segEnd) break;
  }
  return Math.floor(beats / 4) + 1;
}
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- Playfield：传输条显示小节号 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
t = io.open(p2, encoding="utf-8").read()
t = t.replace('import { buildGrid } from "../grid";', 'import { buildGrid, barAt } from "../grid";')
t = t.replace(
    "  const barTimeRef = useRef<HTMLSpanElement>(null);",
    "  const barTimeRef = useRef<HTMLSpanElement>(null);\n  const barNumRef = useRef<HTMLSpanElement>(null);",
)
t = t.replace(
    """          if (barTimeRef.current) barTimeRef.current.textContent = txt;""",
    """          if (barTimeRef.current) barTimeRef.current.textContent = txt;
          if (barNumRef.current) barNumRef.current.textContent = `#${barAt(bpmEvents, ms)}`;""",
)
t = t.replace(
    """        <span className="transport__time" ref={barTimeRef}>""",
    """        <span className="transport__bar" ref={barNumRef} title="当前小节">
          #1
        </span>
        <span className="transport__time" ref={barTimeRef}>""",
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- App：缩放持久化 ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
a = io.open(p3, encoding="utf-8").read()
a = a.replace(
    "  const [zoom, setZoomState] = useState(1);",
    """  const [zoom, setZoomState] = useState(() => {
    const v = Number(localStorage.getItem("rb-editor.zoom") ?? 1);
    return Number.isFinite(v) ? Math.max(0.25, Math.min(4, v)) : 1;
  });""",
)
a = a.replace(
    "  const zoomStep = useCallback",
    """  const persistZoom = (v: number) => {
    try {
      localStorage.setItem("rb-editor.zoom", String(v));
    } catch {
      /* 忽略 */
    }
  };

  const zoomStep = useCallback""",
)
# zoomStep 内部 setZoomState 时落盘
a = a.replace("      setZoomState(next);", "      setZoomState(next);\n      persistZoom(next);")
io.open(p3, "w", encoding="utf-8", newline="\n").write(a)
print("bar + zoom persist ok")
