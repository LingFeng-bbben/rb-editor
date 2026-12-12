import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# startScheduler 接受显式的音频时钟起点
s = s.replace(
    "  const startScheduler = (ctx: AudioContext, offsetMs: number) => {",
    "  const startScheduler = (ctx: AudioContext, offsetMs: number, startedAt: number) => {",
)
s = s.replace(
    """    const s = {
      started: ctx.currentTime,
      offset: offsetMs,""",
    """    const s = {
      started: startedAt,
      offset: offsetMs,""",
)

# play(): bgm 与正解音共用同一个 started（提前 20ms 排，保证两边同一起点）
s = s.replace(
    """    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS) / 1000, buf.duration);
    src.start(0, offset);
    srcRef.current = src;
    startAtRef.current = ctx.currentTime;""",
    """    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS) / 1000, buf.duration);
    // BGM 和正解音都按同一个 AudioContext 时间点排程，做到采样级对齐
    const started = ctx.currentTime + 0.02;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;""",
)
s = s.replace(
    "    if (hitSoundRef.current) startScheduler(ctx, offsetRef.current);",
    "    if (hitSoundRef.current) startScheduler(ctx, offsetRef.current, started);",
)
s = s.replace(
    "    else if (ctx && playingRef.current) startScheduler(ctx, smoothRef.current.pos);",
    "    else if (ctx && playingRef.current)\n      startScheduler(ctx, smoothRef.current.pos, ctx.currentTime + 0.02);",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok", s.count("startedAt"), s.count("+ 0.02"))
