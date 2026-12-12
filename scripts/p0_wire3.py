import io

# ---- MenuBar: Command 扩展 + 菜单项 ----
p = r"E:\RBDX_2.1.0\rb-editor\src\components\MenuBar.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'export type Command = "new" | "import" | "save" | "export" | "song" | "cover" | "preview";',
    'export type Command =\n  | "new"\n  | "import"\n  | "open"\n  | "save"\n  | "export"\n  | "undo"\n  | "redo"\n  | "song"\n  | "cover"\n  | "preview";',
)

s = s.replace(
    """    { cmd: "import", label: "导入 .rb 谱面…", hint: "Ctrl+O" },""",
    """    { cmd: "import", label: "导入 .rb 谱面…", hint: "Ctrl+O" },
    { cmd: "open", label: "打开工程…", hint: "Ctrl+Shift+O" },""",
)
s = s.replace(
    """    { cmd: "song", label: "歌曲信息…" },""",
    """    { cmd: "undo", label: "撤销", hint: "Ctrl+Z" },
    { cmd: "redo", label: "重做", hint: "Ctrl+Shift+Z" },
    { cmd: "song", label: "歌曲信息…" },""",
)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---- App: pkgRef / durationRef / 输入框 / 事件 ----
p2 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
t = io.open(p2, encoding="utf-8").read()

# refs
t = t.replace(
    "  const projRef = useRef<HTMLInputElement>(null);",
    """  const projRef = useRef<HTMLInputElement>(null);
  const pkgRef = useRef<RbPackage | null>(null);
  pkgRef.current = pkg;
  const durationRef = useRef(0);
  durationRef.current = duration;""",
)

# 导入时同步 meta / 音频字节，并复用 applyAudio
old_audio = """      setPkg(p);
      loadPackage(p, difficultyRef.current);

      if (p.bgm) {
        const ctx = (ctxRef.current ??= new AudioContext());
        const data = p.bgm.slice().buffer;
        const buf = await ctx.decodeAudioData(data);
        bufferRef.current = buf;
        setDuration(Math.max(0, buf.duration * 1000 - CLIENT_LEAD_MS));
        setWaveform(buildWaveform(buf));

        // 涓夐娈靛彇鑹叉斁鍒?Worker 閲岀畻锛屽埆鍗′綇鐣岄潰
        const samples = new Float32Array(buf.getChannelData(0));
        const worker = new Worker(new URL("./workers/spectrum.worker.ts", import.meta.url), {
          type: "module",
        });
        worker.onmessage = (ev: MessageEvent<BandAnalysis>) => {
          setSpectrum(ev.data);
          worker.terminate();
        };
        worker.postMessage({ samples, sampleRate: buf.sampleRate }, [samples.buffer]);

      }"""
new_audio = """      setPkg(p);
      setMeta({
        info: p.info,
        cover: p.cover ?? null,
        coverUrl: p.cover ? URL.createObjectURL(new Blob([p.cover as unknown as BlobPart])) : null,
      });
      audioBytesRef.current = p.bgm ?? null;
      loadPackage(p, difficultyRef.current);
      await applyAudio(p.bgm ?? null);"""
assert old_audio in t, "audio block"
t = t.replace(old_audio, new_audio)

# 隐藏 file input + 工程 input
old_input = "      <input"
idx = t.find(old_input)
# 在 return 的 .app 里插入 proj input（放在现有 fileRef input 之后）
t = t.replace(
    'ref={fileRef}',
    'ref={fileRef}',
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("menubar + refs ok")
