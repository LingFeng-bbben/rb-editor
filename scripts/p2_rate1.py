import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# ---------- rate / loop state ----------
s = s.replace(
    "  const [hitSound, setHitSound] = useState(true);",
    """  const [hitSound, setHitSound] = useState(true);
  // 播放倍速（0.5x / 1x）
  const [rate, setRate] = useState(1);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  // A-B 循环（毫秒，null = 未设置）
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const loopRef = useRef<{ a: number | null; b: number | null }>({ a: null, b: null });
  loopRef.current = { a: loopA, b: loopB };""",
)

# ---------- dspPos 考虑倍速 ----------
s = s.replace(
    "    return offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000;",
    "    return offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000 * rateRef.current;",
)

# ---------- 平滑时钟按倍速推进 ----------
s = s.replace(
    "    let pos = sm.pos + (now - sm.perf);",
    "    let pos = sm.pos + (now - sm.perf) * rateRef.current;",
)

# ---------- tick 里处理 A-B 循环 ----------
s = s.replace(
    """    pushNow(pos);
    rafRef.current = requestAnimationFrame(tick);""",
    """    // A-B 循环：越过 B 就跳回 A
    const { a, b } = loopRef.current;
    if (a !== null && b !== null && b > a && pos >= b) {
      offsetRef.current = a;
      smoothRef.current = { perf: now, pos: a };
      lastSyncRef.current = now;
      void resync();
      pushNow(a);
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    pushNow(pos);
    rafRef.current = requestAnimationFrame(tick);""",
)

# ---------- play / resync 应用 playbackRate 与倍速下的排程 ----------
s = s.replace(
    """    const started = ctx.currentTime + 0.02;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;""",
    """    const started = ctx.currentTime + 0.02;
    src.playbackRate.value = rateRef.current;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;""",
)
s = s.replace(
    """    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    const started = ctx.currentTime + 0.02;
    src.start(started, offset);""",
    """    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    const started = ctx.currentTime + 0.02;
    src.playbackRate.value = rateRef.current;
    src.start(started, offset);""",
)

# 正解音排程按倍速换算
s = s.replace(
    "        const when = s.started + (t - s.offset) / 1000;",
    "        const when = s.started + (t - s.offset) / 1000 / rateRef.current;",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("rate + loop core ok")
