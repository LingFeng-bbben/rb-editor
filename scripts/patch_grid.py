import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("  const { grid, bars } = useMemo(() => {")
end = s.index("  const bpmLines = useMemo(")
new = '''  const { grid, bars } = useMemo(() => {
    const g: { y: number; kind: "bar" | "beat" | "sub"; key: string }[] = [];
    const b: { y: number; num: number }[] = [];
    if (!ready) return { grid: g, bars: b };

    const stepBeats = 4 / quant;
    const pxStep = stepBeats * 76 * zoom;
    const stride = Math.max(1, Math.ceil(5 / Math.max(pxStep, 0.001)));
    const step = stepBeats * stride;

    const events = (bpmEvents.length ? [...bpmEvents] : [{ time: 0, bpm: 175 }]).sort(
      (x, z) => x.time - z.time,
    );
    const origin = events[0].time;
    const end = Math.max(endTime, duration, 1000);
    // 只生成可见窗口内的线（外面留半屏余量）
    const margin = Math.max(1000, (win.to - win.from) * 0.6);
    const from = Math.max(origin - 1, win.from - margin);
    const to = Math.min(end, win.to + margin);

    let beatAt = 0; // 段起点对应的全局拍号
    let lastBar = -1e9;

    for (let i = 0; i < events.length; i++) {
      const segStart = i === 0 ? origin : events[i].time;
      const segEnd = i + 1 < events.length ? events[i + 1].time : Number.POSITIVE_INFINITY;
      const beatMs = 60000 / (events[i].bpm > 0 ? events[i].bpm : 120);

      if (segStart < to && segEnd > from) {
        // 段内从自己起点开始、每 step 拍一条，绝不越过段尾
        const firstM = Math.max(0, Math.ceil((from - segStart) / beatMs / step - 1e-9));
        for (let m = firstM; ; m++) {
          const t = segStart + m * step * beatMs;
          if (t > segEnd || t > to) break;
          if (t < from) continue;
          const k = beatAt + m * step;
          const y = yFor(t, judgeY - HEADER_H, 0);
          const isBar = Math.abs(k / 4 - Math.round(k / 4)) < 1e-6;
          const isBeat = Math.abs(k - Math.round(k)) < 1e-6;
          g.push({ y, kind: isBar ? "bar" : isBeat ? "beat" : "sub", key: `s${i}-${m}` });
          if (isBar && k / 4 > lastBar + 0.5) {
            lastBar = k / 4;
            b.push({ y, num: Math.round(k / 4) + 1 });
          }
        }
      }

      if (segEnd === Number.POSITIVE_INFINITY) break;
      beatAt += (segEnd - segStart) / beatMs;
    }
    return { grid: g, bars: b };
  }, [ready, quant, bpmEvents, endTime, duration, judgeY, zoom, win]);

'''
s = s[:start] + new + s[end:]

# 可见窗口 state：每滚动半屏才更新一次
s = s.replace(
    """  const [band, setBand] = useState<(Hit & { y1: number; y2: number }) | null>(null);""",
    """  const [band, setBand] = useState<(Hit & { y1: number; y2: number }) | null>(null);
  const [win, setWin] = useState({ from: -1e9, to: 1e9 });
  const winRef = useRef(win);""",
)

s = s.replace(
    """        drawWaveRef.current(ms);""",
    """        drawWaveRef.current(ms);

        // 可见时间窗（上下各留半屏），只在滚出缓存范围时才更新 state
        const spanMs = bodyH / pxPerMs();
        const top = ms + spanMs * 1.2;
        const bot = ms - spanMs * 0.4;
        if (top > winRef.current.to || bot < winRef.current.from) {
          const next = { from: bot, to: top };
          winRef.current = next;
          setWin(next);
        }""",
)

# SideTrack 传入范围做池化
s = s.replace(
    '<SideTrack side="red" judgeY={judgeY} height={h} notes={notes} chains={chains} />',
    '<SideTrack side="red" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} />',
)
s = s.replace(
    '<SideTrack side="blue" judgeY={judgeY} height={h} notes={notes} chains={chains} />',
    '<SideTrack side="blue" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} />',
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield grid/win ok")
