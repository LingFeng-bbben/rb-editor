import io

# Playfield: 滚轮把原始 deltaY 传出去
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()
s = s.replace("else onScrollBy(e.deltaY * 6);", "else onScrollBy(e.deltaY);")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# App: 方向反转 + 按缩放换算 + 同步起播点
p2 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p2, encoding="utf-8").read()

t = t.replace('import { NOW, setZoom } from "./geometry";', 'import { NOW, pxPerMs, setZoom } from "./geometry";')

old = """  const scrollBy = useCallback((ms: number) => pushNow(nowRef.current + ms), [pushNow]);"""
new = """  // 滚轮：方向与文档相反（向下 = 回到更早），并按当前缩放换算成时间
  const scrollBy = useCallback(
    (deltaY: number) => {
      const msPerPx = 1 / pxPerMs();
      const target = Math.max(0, nowRef.current - deltaY * 3 * msPerPx);
      pushNow(target);
      offsetRef.current = target;
      if (!playingRef.current) return;
      // 播放中滚动：稍等一下再对齐音频，避免每个滚轮事件都重启一次 buffer
      window.clearTimeout(resyncTimerRef.current);
      resyncTimerRef.current = window.setTimeout(() => {
        if (playingRef.current) void resync();
      }, 140);
    },
    [pushNow, resync],
  );"""
assert old in t
t = t.replace(old, new)

# resync：保持 offsetRef 不变，重新起播
anchor = "  const pause = useCallback(() => {"
resync_fn = """  /** 重新对音频时钟起播（滚动/微调后调用，不改变 offsetRef） */
  const resync = useCallback(async () => {
    const ctx = ctxRef.current;
    const buf = bufferRef.current;
    if (!ctx || !buf) return;
    try {
      srcRef.current?.stop();
    } catch {
      /* 已经停了 */
    }
    srcRef.current = null;
    stopTicking();

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS) / 1000, buf.duration);
    const started = ctx.currentTime + 0.02;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    lastSyncRef.current = performance.now();
    if (hitSoundRef.current) startScheduler(ctx, offsetRef.current, started);
    tick();
  }, [tick]);

"""
t = t.replace(anchor, resync_fn + anchor, 1)

# 需要 resyncTimerRef
t = t.replace("  const rafRef = useRef(0);", "  const rafRef = useRef(0);\n  const resyncTimerRef = useRef(0);")

io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("wheel direction + resync wired")
