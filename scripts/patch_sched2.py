import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# play(): 起排程
s = s.replace(
    """    startAtRef.current = ctx.currentTime;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    prevNowRef.current = offsetRef.current;""",
    """    startAtRef.current = ctx.currentTime;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    if (hitSoundRef.current) startScheduler(ctx, offsetRef.current);""",
)

# pause(): 停排程
s = s.replace(
    """  const pause = useCallback(() => {
    const ctx = ctxRef.current;
    if (ctx) offsetRef.current = smoothRef.current.pos;""",
    """  const pause = useCallback(() => {
    stopScheduler();
    const ctx = ctxRef.current;
    if (ctx) offsetRef.current = smoothRef.current.pos;""",
)

# 停止播放（导入/换难度）
s = s.replace(
    """  const stopPlayback = useCallback(() => {
    try {""",
    """  const stopPlayback = useCallback(() => {
    stopScheduler();
    try {""",
)

# 开关打击音时立刻生效
s = s.replace(
    """  useEffect(() => {
    hitSoundRef.current = hitSound;
  }, [hitSound]);""",
    """  useEffect(() => {
    hitSoundRef.current = hitSound;
    const ctx = ctxRef.current;
    if (!hitSound) stopScheduler();
    else if (ctx && playingRef.current) startScheduler(ctx, smoothRef.current.pos);
  }, [hitSound]);""",
)

# 清理未用的 prevNowRef
s = s.replace("  const prevNowRef = useRef(0);\n", "")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("wired", s.count("startScheduler"), s.count("stopScheduler"))
