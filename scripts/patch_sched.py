import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index("  const click = useCallback((ctx: AudioContext) => {")
end = s.index("  const tick = useCallback(() => {")
new = '''  /** 打击音 buffer 只建一次 */
  const ensureClick = (ctx: AudioContext) => {
    if (clickBufRef.current) return clickBufRef.current;
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] =
        Math.sin((2 * Math.PI * 1200 * i) / ctx.sampleRate) *
        Math.exp(-i / (len * 0.22)) *
        0.6;
    }
    clickBufRef.current = buf;
    return buf;
  };

  // 正解音排程：照 MajdataNet 的 Transport.schedule，全部按 AudioContext 时钟定时
  const schedRef = useRef<{
    started: number;
    offset: number;
    next: number;
    timer: number;
    order: MNote[];
    voices: Set<AudioBufferSourceNode>;
  } | null>(null);

  const stopScheduler = () => {
    const s = schedRef.current;
    if (!s) return;
    clearInterval(s.timer);
    for (const v of s.voices) {
      try {
        v.stop();
      } catch {
        /* already ended */
      }
      v.disconnect();
    }
    s.voices.clear();
    schedRef.current = null;
  };

  const startScheduler = (ctx: AudioContext, offsetMs: number) => {
    stopScheduler();
    const order = [...notesRef.current].sort((a, b) => a.time - b.time);
    let i = order.findIndex((n) => n.time >= offsetMs);
    if (i < 0) i = order.length;
    const s = {
      started: ctx.currentTime,
      offset: offsetMs,
      next: i,
      timer: 0,
      order,
      voices: new Set<AudioBufferSourceNode>(),
    };
    schedRef.current = s;

    const AHEAD = 1.5; // 提前排 1.5 秒
    const LATE = 0.05; // 迟到超过 50ms 就不响了
    const pump = () => {
      if (schedRef.current !== s) return;
      const now = ctx.currentTime;
      const buf = ensureClick(ctx);
      while (s.next < s.order.length) {
        const n = s.order[s.next];
        const when = s.started + (n.time - s.offset) / 1000;
        if (when > now + AHEAD) break;
        if (when >= now - LATE) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.start(Math.max(when, now));
          s.voices.add(src);
          src.onended = () => {
            s.voices.delete(src);
            src.disconnect();
          };
        }
        s.next++;
      }
    };
    pump();
    s.timer = window.setInterval(pump, 250);
  };

'''
s = s[:start] + new + s[end:]

old_tick_hit = """    // 判定线打击音
    if (hitSoundRef.current && pos > prevNowRef.current && pos - prevNowRef.current < 400) {
      let played = 0;
      for (const n of notesRef.current) {
        if (n.time > prevNowRef.current && n.time <= pos) {
          click(ctx);
          if (++played >= 6) break;
        }
      }
    }
    prevNowRef.current = pos;

"""
s = s.replace(old_tick_hit, "")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok", "startScheduler" in s, "click(ctx)" in s)
