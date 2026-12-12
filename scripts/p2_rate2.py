import io

# ---------- Playfield：倍速 / A-B 控件 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "  onDelayChange: (v: number) => void;",
    """  onDelayChange: (v: number) => void;
  rate: number;
  onRate: (v: number) => void;
  loopA: number | null;
  loopB: number | null;
  onLoopStart: () => void;
  onLoopEnd: () => void;
  onLoopClear: () => void;""",
)
s = s.replace(
    "  onDelayChange,",
    "  onDelayChange,\n  rate,\n  onRate,\n  loopA,\n  loopB,\n  onLoopStart,\n  onLoopEnd,\n  onLoopClear,",
    1,
)

old = """        <label className="transport__delay" title="谱面相对音频的偏移，只是编辑器设置，不会写进谱面">"""
new = """        <button
          className="transport__btn transport__btn--small"
          title="切换播放倍速"
          onClick={() => onRate(rate === 1 ? 0.5 : 1)}
        >
          {rate === 1 ? "1x" : "0.5x"}
        </button>
        <div className="transport__loop" title="A-B 循环：分别点 A / B 设起止，再点一次取消">
          <button
            className={`transport__btn transport__btn--small ${loopA !== null ? "is-on" : ""}`}
            onClick={onLoopStart}
          >
            A
          </button>
          <button
            className={`transport__btn transport__btn--small ${loopB !== null ? "is-on" : ""}`}
            onClick={onLoopEnd}
          >
            B
          </button>
          <button className="transport__btn transport__btn--small" onClick={onLoopClear}>
            ✕
          </button>
        </div>
        <label className="transport__delay" title="谱面相对音频的偏移，只是编辑器设置，不会写进谱面">"""
assert old in s
s = s.replace(old, new)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- App：传参 + 倍速变化时重同步 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p2, encoding="utf-8").read()

t = t.replace(
    "          onDelayChange={changeDelay}",
    """          onDelayChange={changeDelay}
          rate={rate}
          onRate={setRate}
          loopA={loopA}
          loopB={loopB}
          onLoopStart={() => setLoopA((v) => (v === null ? Math.round(nowRef.current) : null))}
          onLoopEnd={() => setLoopB((v) => (v === null ? Math.round(nowRef.current) : null))}
          onLoopClear={() => {
            setLoopA(null);
            setLoopB(null);
          }}""",
)

# 倍速变化：播放中重新起播（让 playbackRate 生效）
t = t.replace(
    "  // 谱面延迟：只是编辑器设置，不写进谱面；播放中改动会重新对齐音频",
    """  // 倍速变化：播放中重新起播，让 playbackRate 生效
  useEffect(() => {
    if (!playingRef.current) return;
    window.clearTimeout(resyncTimerRef.current);
    resyncTimerRef.current = window.setTimeout(() => {
      if (playingRef.current) void resync();
    }, 60);
  }, [rate, resync]);

  // 谱面延迟：只是编辑器设置，不写进谱面；播放中改动会重新对齐音频""",
)

io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("rate/loop ui ok")
