import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

# ---------- imports ----------
s = s.replace(
    'import type { RbChart } from "./rb/rbff";',
    'import type { RbChart } from "./rb/rbff";\n'
    'import { exportPackage } from "./rb/exportRb";\n'
    'import { saveProjectFile, loadProjectFile } from "./rb/projFile";\n'
    "import { K1, K2 } from \"./rb/keys\";",
)

# ---------- 工具函数：下载 ----------
s = s.replace(
    "function fmt(ms: number) {",
    """function downloadBytes(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/octet-stream" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function fmt(ms: number) {""",
)

# ---------- state / refs ----------
anchor = "  const stopTicking = () => {"
add = '''  // 工程元数据（info / 封面）与音频原始字节
  const [meta, setMeta] = useState<ProjectMeta>({ info: {}, cover: null, coverUrl: null });
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const audioBytesRef = useRef<Uint8Array | null>(null);
  const audioNameRef = useRef<string>("bgm.m4a");
  const projRef = useRef<HTMLInputElement>(null);

  /** 把音频字节解码成播放 buffer + 波形 + 频谱着色 */
  const applyAudio = useCallback(async (bytes: Uint8Array | null) => {
    if (!bytes) {
      bufferRef.current = null;
      setWaveform(null);
      setDuration(0);
      return;
    }
    const ctx = (ctxRef.current ??= new AudioContext());
    const data = bytes.slice().buffer;
    const buf = await ctx.decodeAudioData(data);
    bufferRef.current = buf;
    setDuration(Math.max(0, buf.duration * 1000 - CLIENT_LEAD_MS));
    setWaveform(buildWaveform(buf));

    const samples = new Float32Array(buf.getChannelData(0));
    const worker = new Worker(new URL("./workers/spectrum.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (ev: MessageEvent<BandAnalysis>) => {
      setSpectrum(ev.data);
      worker.terminate();
    };
    worker.postMessage({ samples, sampleRate: buf.sampleRate }, [samples.buffer]);
  }, []);

''' + anchor
assert anchor in s
s = s.replace(anchor, add, 1)

# ---------- 保存 / 新建 / 打开工程 / 导出 ----------
anchor2 = "  /** 重新随机轨道 */"
add2 = '''  /** 把三难度数据（含当前编辑区）收齐 */
  const collectCharts = useCallback(() => {
    const out = {} as Record<Difficulty, ChartData>;
    for (const d of DIFFS) {
      out[d] = d === difficultyRef.current ? cloneChart(chartRef.current) : chartsRef.current[d];
    }
    return out;
  }, []);

  const songName = () => {
    const title = metaRef.current.info.title || "未命名";
    const id = metaRef.current.info.id ?? 0;
    return `${id}_${title}`.replace(/[\\\\/:*?"<>|]/g, "_");
  };

  const saveProjectNow = useCallback(() => {
    const bytes = saveProjectFile(
      metaRef.current,
      collectCharts(),
      audioBytesRef.current,
      audioNameRef.current,
    );
    downloadBytes(bytes, `${songName()}.rbproj`);
  }, [collectCharts]);

  const resetProject = useCallback(() => {
    stopPlayback();
    setPkg(null);
    setChart(null);
    setMeta({ info: {}, cover: null, coverUrl: null });
    audioBytesRef.current = null;
    for (const d of DIFFS) chartsRef.current[d] = emptyChart();
    historyRef.current = {
      Basic: { past: [], future: [] },
      Medium: { past: [], future: [] },
      Hard: { past: [], future: [] },
    };
    loadChart(chartsRef.current[difficultyRef.current]);
    setWaveform(null);
    setSpectrum(null);
    setDuration(0);
    bufferRef.current = null;
    pushNow(0);
  }, [loadChart, pushNow, stopPlayback]);

  const openProjectFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const proj = loadProjectFile(bytes);
      stopPlayback();
      setPkg(null);
      setChart(null);
      setMeta(proj.meta);
      audioBytesRef.current = proj.audio;
      audioNameRef.current = proj.audioName ?? "bgm.m4a";
      for (const d of DIFFS) chartsRef.current[d] = proj.charts[d];
      historyRef.current = {
        Basic: { past: [], future: [] },
        Medium: { past: [], future: [] },
        Hard: { past: [], future: [] },
      };
      openDifficulty(difficultyRef.current);
      pushNow(0);
      await applyAudio(proj.audio);
    } catch (err) {
      console.error(err);
      alert(`打开工程失败：${(err as Error).message}`);
    }
  };

  const doExport = useCallback(() => {
    const p = pkgRef.current;
    if (!p) {
      alert("导出需要先导入一个官方 .rb 包（复用它的音频、封面和条目）");
      return;
    }
    const key = p.keyName === "K1" ? K1 : K2;
    const bytes = exportPackage({
      pkg: p,
      meta: metaRef.current,
      charts: collectCharts(),
      key,
      durationMs: durationRef.current,
    });
    downloadBytes(bytes, `${songName()}.rb`);
  }, [collectCharts]);

''' + anchor2
assert anchor2 in s
s = s.replace(anchor2, add2, 1)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app project/export funcs ok")
