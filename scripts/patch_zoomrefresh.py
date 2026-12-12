import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) 抽出「应用滚动位移」和「重算可见窗口」，缩放/改尺寸时也调用
old_setnow = """      setNow(ms: number) {
        nowRef.current = ms;
        const el = fieldRef.current;
        if (el) {
          const ty = `translateY(${ms * pxPerMs()}px)`;
          const layers = el.getElementsByClassName("scroll-y");
          for (let i = 0; i < layers.length; i++) (layers[i] as HTMLElement).style.transform = ty;
        }
        drawWaveRef.current(ms);"""
new_setnow = """      setNow(ms: number) {
        nowRef.current = ms;
        applyScroll(ms);
        drawWaveRef.current(ms);"""
assert old_setnow in s
s = s.replace(old_setnow, new_setnow)

# 插入 applyScroll / refreshWindow 定义（放在 useImperativeHandle 之前）
anchor = "  useImperativeHandle("
helpers = '''  /** 把静态布局整体平移到当前时间 */
  const applyScroll = (ms: number) => {
    const el = fieldRef.current;
    if (!el) return;
    const ty = `translateY(${ms * pxPerMs()}px)`;
    const layers = el.getElementsByClassName("scroll-y");
    for (let i = 0; i < layers.length; i++) (layers[i] as HTMLElement).style.transform = ty;
  };

  /** 按当前缩放/高度重算可见窗口（缩放后必须重算，否则窗口外的音符会被裁掉） */
  const refreshWindow = () => {
    const spanMs = bodyH / pxPerMs();
    const top = nowRef.current + spanMs * 1.2;
    const bot = nowRef.current - spanMs * 0.4;
    const pad = spanMs * 0.5;
    const next = { from: bot - pad, to: top + pad };
    winRef.current = next;
    setWin(next);
    applyScroll(nowRef.current);
  };

'''
s = s.replace(anchor, helpers + anchor, 1)

# 2) setNow 里的窗口更新复用同一套（保留节流逻辑）
old_win = """        // 可见时间窗（上下各留半屏），只在滚出缓存范围时才更新 state
        const spanMs = bodyH / pxPerMs();
        const top = ms + spanMs * 1.2;
        const bot = ms - spanMs * 0.4;
        if (top > winRef.current.to || bot < winRef.current.from) {
          const pad = spanMs * 0.5;
          const next = { from: bot - pad, to: top + pad };
          winRef.current = next;
          setWin(next);
        }"""
new_win = """        // 可见时间窗（上下各留半屏），只在滚出缓存范围时才更新 state
        const spanMs = bodyH / pxPerMs();
        const top = ms + spanMs * 1.2;
        const bot = ms - spanMs * 0.4;
        if (top > winRef.current.to || bot < winRef.current.from) refreshWindow();"""
assert old_win in s
s = s.replace(old_win, new_win)

# 3) 缩放 / 高度变化时强制刷新
old_effect = """  // 波形数据或高度变化时立刻重画一次（不然要等播放才刷新）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waveform, spectrum, bodyH]);"""
new_effect = """  // 缩放 / 高度变化：重算可见窗口 + 重新应用滚动位移（否则 note 会被裁掉/错位）
  useEffect(() => {
    if (bodyH <= 0) return;
    refreshWindow();
    drawWaveRef.current(nowRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, bodyH]);

  // 波形数据变化时立刻重画一次（不然要等播放才刷新）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waveform, spectrum]);"""
assert old_effect in s
s = s.replace(old_effect, new_effect)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("zoom refresh ok")
