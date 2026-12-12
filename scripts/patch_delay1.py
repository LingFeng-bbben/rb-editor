import io

# ---------------- App：delay state + 播放偏移 ----------------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

anchor = "  const [hitSound, setHitSound]"
assert anchor in s
s = s.replace(
    anchor,
    """  // 谱面延迟（编辑器设置，不写进谱面）：正值 = 谱面相对音频推后
  const [delay, setDelay] = useState(() => {
    const v = Number(localStorage.getItem("rb-editor.delay") ?? 0);
    return Number.isFinite(v) ? Math.max(-5000, Math.min(5000, Math.round(v))) : 0;
  });
  const delayRef = useRef(delay);
  delayRef.current = delay;
  const changeDelay = useCallback((v: number) => {
    const next = Math.max(-5000, Math.min(5000, Math.round(Number.isFinite(v) ? v : 0)));
    setDelay(next);
    try {
      localStorage.setItem("rb-editor.delay", String(next));
    } catch {
      /* 忽略隐私模式 */
    }
  }, []);

""" + anchor,
)

# 播放/重同步的音频文件偏移加上 delay
s = s.replace(
    "    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS) / 1000, buf.duration);",
    "    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);",
)

# 传给 Playfield
s = s.replace(
    "          onTogglePlay={togglePlay}",
    "          onTogglePlay={togglePlay}\n          delay={delay}\n          onDelayChange={changeDelay}",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app delay wired", s.count("delayRef.current"))
