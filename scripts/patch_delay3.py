import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 把 changeDelay 从早期位置移除（它需要 resync）
early = """  const changeDelay = useCallback((v: number) => {
    const next = Math.max(-5000, Math.min(5000, Math.round(Number.isFinite(v) ? v : 0)));
    setDelay(next);
    try {
      localStorage.setItem("rb-editor.delay", String(next));
    } catch {
      /* 忽略隐私模式 */
    }
  }, []);

"""
assert early in s
s = s.replace(early, "")

# 2) 放到 scrollBy 之后，播放中改延迟也会重新对齐音频
anchor = "  const togglePlay = useCallback(() => {"
new_fn = """  // 谱面延迟：只是编辑器设置，不写进谱面；播放中改动会重新对齐音频
  const changeDelay = useCallback(
    (v: number) => {
      const next = Math.max(-5000, Math.min(5000, Math.round(Number.isFinite(v) ? v : 0)));
      setDelay(next);
      try {
        localStorage.setItem("rb-editor.delay", String(next));
      } catch {
        /* 隐私模式忽略 */
      }
      if (!playingRef.current) return;
      window.clearTimeout(resyncTimerRef.current);
      resyncTimerRef.current = window.setTimeout(() => {
        if (playingRef.current) void resync();
      }, 160);
    },
    [resync],
  );

"""
assert anchor in s
s = s.replace(anchor, new_fn + anchor, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("changeDelay moved", s.count("changeDelay"))
