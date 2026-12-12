import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# ---------- imports ----------
s = s.replace(
    'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";',
    'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";\n'
    'import {\n  DIFFS,\n  emptyChart,\n  cloneChart,\n  type ChartData,\n  type ProjectMeta,\n} from "./project";',
)

# ---------- 三难度独立数据 + 撤销栈 ----------
anchor = "  const fileRef = useRef<HTMLInputElement>(null);"
add = '''  // ── 三难度独立谱面：当前编辑的四份数据 + 另外两个难度的存档 ──
  const chartsRef = useRef<Record<Difficulty, ChartData>>({
    Basic: emptyChart(),
    Medium: emptyChart(),
    Hard: emptyChart(),
  });
  const chartRef = useRef<ChartData>({ notes, chains, bpmEvents, links, version: 14, flyTime: 2400 });
  chartRef.current = {
    notes,
    chains,
    bpmEvents,
    links,
    version: chartRef.current.version,
    flyTime: chartRef.current.flyTime,
  };
  const difficultyRef = useRef<Difficulty>(difficulty);
  difficultyRef.current = difficulty;

  // 撤销 / 重做：按难度各自一份快照栈
  const historyRef = useRef<Record<Difficulty, { past: ChartData[]; future: ChartData[] }>>({
    Basic: { past: [], future: [] },
    Medium: { past: [], future: [] },
    Hard: { past: [], future: [] },
  });
  const lastTouchRef = useRef({ key: "", at: 0 });

  const loadChart = useCallback((c: ChartData) => {
    setNotes(c.notes);
    setChains(c.chains);
    setBpmEvents(c.bpmEvents);
    setLinks(c.links);
    chartRef.current = { ...chartRef.current, ...c };
  }, []);

  /** 记录一次可撤销的修改；同一个 key 的连续修改（拖动）合并成一步 */
  const touch = useCallback((key: string, force = true) => {
    const now = performance.now();
    const h = historyRef.current[difficultyRef.current];
    if (!force && lastTouchRef.current.key === key && now - lastTouchRef.current.at < 700) {
      lastTouchRef.current.at = now;
      return;
    }
    lastTouchRef.current = { key, at: now };
    h.past.push(cloneChart(chartRef.current));
    if (h.past.length > 200) h.past.shift();
    h.future.length = 0;
  }, []);

  const undo = useCallback(() => {
    const h = historyRef.current[difficultyRef.current];
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(cloneChart(chartRef.current));
    loadChart(prev);
  }, [loadChart]);

  const redo = useCallback(() => {
    const h = historyRef.current[difficultyRef.current];
    const next = h.future.pop();
    if (!next) return;
    h.past.push(cloneChart(chartRef.current));
    loadChart(next);
  }, [loadChart]);

''' + anchor
assert anchor in s
s = s.replace(anchor, add, 1)

# ---------- 难度切换：存旧读新，不再从包里重读 ----------
old_switch = """  const applyChart = useCallback((p: RbPackage, diff: Difficulty) => {
    const c = p.charts[diff] ?? p.charts.Hard ?? p.charts.Medium ?? p.charts.Basic;
    if (!c) return;
    stopPlayback();
    setChart(c);
    setNotes(chartToNotes(c, randSeed));
    setChains(chartChains(c));
    setBpmEvents([
      { time: 0, bpm: c.bpm },
      ...c.bpms.filter((b) => b.time > 0 && b.bpm > 0),
    ]);
    setLinks(chartLinks(c));
    pushNow(0);
  }, [stopPlayback, randSeed]);

  useEffect(() => {
    if (pkg) applyChart(pkg, difficulty);
  }, [difficulty, pkg, applyChart]);"""
new_switch = """  /** 把某个难度从存档里读进编辑区 */
  const openDifficulty = useCallback(
    (d: Difficulty) => {
      const c = chartsRef.current[d];
      loadChart(c);
      setChart(pkg?.charts[d] ?? pkg?.charts.Hard ?? pkg?.charts.Medium ?? pkg?.charts.Basic ?? null);
      difficultyRef.current = d;
      setDifficulty(d);
    },
    [loadChart, pkg],
  );

  /** 切换难度：先存当前，再读目标 */
  const switchDifficulty = useCallback(
    (d: Difficulty) => {
      if (d === difficultyRef.current) return;
      chartsRef.current[difficultyRef.current] = cloneChart(chartRef.current);
      openDifficulty(d);
    },
    [openDifficulty],
  );

  /** 导入 / 新建：把整个包展开成三份独立谱面 */
  const loadPackage = useCallback(
    (p: RbPackage, d: Difficulty) => {
      stopPlayback();
      for (const diff of DIFFS) {
        const c = p.charts[diff];
        if (!c) {
          chartsRef.current[diff] = emptyChart();
          continue;
        }
        chartsRef.current[diff] = {
          notes: chartToNotes(c, randSeed),
          chains: chartChains(c),
          bpmEvents: [{ time: 0, bpm: c.bpm }, ...c.bpms.filter((b) => b.time > 0 && b.bpm > 0)],
          links: chartLinks(c),
          version: c.version,
          flyTime: c.notes[0]?.flyTime || 2400,
        };
      }
      historyRef.current = {
        Basic: { past: [], future: [] },
        Medium: { past: [], future: [] },
        Hard: { past: [], future: [] },
      };
      openDifficulty(d);
      pushNow(0);
    },
    [openDifficulty, pushNow, randSeed, stopPlayback],
  );"""
assert old_switch in s
s = s.replace(old_switch, new_switch)

# 导入时调用 loadPackage
s = s.replace(
    """      setPkg(p);
      applyChart(p, difficulty);""",
    """      setPkg(p);
      loadPackage(p, difficultyRef.current);""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("stage1 base ok")
