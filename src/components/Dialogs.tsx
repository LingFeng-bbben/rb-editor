import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { RbInfo } from "../rb/package";
import type { PreviewSegment } from "../audioEncode";
import { buildWaveform } from "../waveform";
import { fmt } from "../util";

export function Modal({
  title,
  sub,
  children,
  footer,
  onClose,
  wide,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  footer: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div className="scrim" onMouseDown={onClose}>
      <div
        className={`dialog ${wide ? "dialog--wide" : ""}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="dialog__head">
          <div>
            <h2 className="dialog__title">{title}</h2>
            {sub && <p className="dialog__sub">{sub}</p>}
          </div>
          <button className="dialog__close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>
        <div className="dialog__body">{children}</div>
        <div className="dialog__foot">{footer}</div>
      </div>
    </div>
  );
}

const LEVELS = Array.from({ length: 15 }, (_, i) => i + 1);
type LevelKey = "basic" | "medium" | "hard";

function levelText(n: number | undefined): string {
  return n === undefined ? "" : String(n);
}

function parseLevelText(raw: string): number {
  const text = raw.trim();
  if (!text) return 0;
  const n = Number(text);
  return Number.isFinite(n) ? n : 0;
}

export interface SongInfoDraft {
  info: Partial<RbInfo>;
  levels: Record<LevelKey, string>;
}

export function songInfoDraft(info: Partial<RbInfo>): SongInfoDraft {
  return {
    info: { ...info },
    levels: {
      basic: levelText(info.levels?.basic),
      medium: levelText(info.levels?.medium),
      hard: levelText(info.levels?.hard),
    },
  };
}

export function songInfoDraftToInfo(draft: SongInfoDraft): Partial<RbInfo> {
  return {
    ...draft.info,
    levels: {
      basic: parseLevelText(draft.levels.basic),
      medium: parseLevelText(draft.levels.medium),
      hard: parseLevelText(draft.levels.hard),
    },
  };
}

export function SongInfoFields({
  value,
  bpmMin,
  bpmMax,
  onChange,
}: {
  value: SongInfoDraft;
  bpmMin: number;
  bpmMax: number;
  onChange: (draft: SongInfoDraft) => void;
}) {
  const listId = useId();
  const set = (patch: Partial<RbInfo>) =>
    onChange({ ...value, info: { ...value.info, ...patch } });
  const setLevel = (k: LevelKey, raw: string) =>
    onChange({ ...value, levels: { ...value.levels, [k]: raw } });

  const textField = (label: string, valueText: string, onText: (s: string) => void) => (
    <label className="sfield">
      <span className="sfield__label">{label}</span>
      <input className="finput" value={valueText} onChange={(e) => onText(e.target.value)} />
    </label>
  );

  const levelField = (k: LevelKey, label: string, cls: string) => (
    <label className={`sfield ${cls}`}>
      <span className="sfield__label">{label}</span>
      <input
        className="finput sfield__level"
        type="number"
        step="any"
        list={listId}
        value={value.levels[k]}
        onChange={(e) => setLevel(k, e.target.value)}
        title="可直接输入任意数字；下拉列表 1–15 只是快捷选择"
      />
    </label>
  );

  return (
    <>
      <div className="songform">
        <label className="sfield">
          <span className="sfield__label">歌曲 ID</span>
          <input
            className="finput"
            type="number"
            value={value.info.id ?? 0}
            onChange={(e) => set({ id: Number(e.target.value) || 0 })}
          />
        </label>
        <label className="sfield" title="由谱面 BPM 推导，不可编辑">
          <span className="sfield__label">最低 BPM</span>
          <input className="finput" readOnly value={Math.round(bpmMin)} />
        </label>
        <label className="sfield" title="由谱面 BPM 推导，不可编辑">
          <span className="sfield__label">最高 BPM</span>
          <input className="finput" readOnly value={Math.round(bpmMax)} />
        </label>
        {textField("曲名", value.info.title ?? "", (x) => set({ title: x }))}
        {textField("曲名读音", value.info.titleHira ?? "", (x) => set({ titleHira: x }))}
        {textField("曲名罗马字", value.info.titleRoman ?? "", (x) => set({ titleRoman: x }))}
        {textField("作者名", value.info.artist ?? "", (x) => set({ artist: x }))}
        {textField("作者读音", value.info.artistHira ?? "", (x) => set({ artistHira: x }))}
        {textField("作者罗马字", value.info.artistRoman ?? "", (x) => set({ artistRoman: x }))}
        {levelField("basic", "难度 Basic", "sfield--basic")}
        {levelField("medium", "难度 Medium", "sfield--medium")}
        {levelField("hard", "难度 Hard", "sfield--hard")}
      </div>
      <datalist id={listId}>
        {LEVELS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </>
  );
}

export function SongInfoDialog({
  info,
  bpmMin,
  bpmMax,
  onClose,
  onSave,
}: {
  info: Partial<RbInfo>;
  bpmMin: number;
  bpmMax: number;
  onClose: () => void;
  onSave: (info: Partial<RbInfo>) => void;
}) {
  const [draft, setDraft] = useState<SongInfoDraft>(() => songInfoDraft(info));
  const save = () => onSave({ ...songInfoDraftToInfo(draft), bpmMin, bpmMax });

  return (
    <Modal
      title="歌曲信息"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn btn--primary" onClick={save}>
            确定
          </button>
        </>
      }
    >
      <SongInfoFields
        value={draft}
        bpmMin={bpmMin}
        bpmMax={bpmMax}
        onChange={setDraft}
      />
    </Modal>
  );
}

export function CoverPicker({
  preview,
  onFile,
}: {
  preview: string | null;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="cover">
      <div className="dropzone" onClick={() => inputRef.current?.click()}>
        {preview ? (
          <img className="dropzone__preview" src={preview} alt="封面" />
        ) : (
          <div className="dropzone__thumb" />
        )}
        <span>点击选择图片</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function CoverDialog({
  current,
  onClose,
  onPick,
}: {
  current: string | null;
  onClose: () => void;
  onPick: (bytes: Uint8Array | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(current);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  // 封面异步载入（或弹窗先打开、包后加载）时同步预览；用户已选新图则不覆盖
  useEffect(() => {
    if (!bytes) setPreview(current);
  }, [current, bytes]);

  const pick = async (file: File) => {
    const b = new Uint8Array(await file.arrayBuffer());
    setBytes(b);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(new Blob([b as unknown as BlobPart]));
    urlRef.current = url;
    setPreview(url);
  };

  return (
    <Modal
      title="设置封面"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn" onClick={() => onPick(null)}>
            清除
          </button>
          <button className="btn btn--primary" disabled={!bytes} onClick={() => onPick(bytes)}>
            应用
          </button>
        </>
      }
    >
      <CoverPicker preview={preview} onFile={(f) => void pick(f)} />
    </Modal>
  );
}

export function PreviewRangeEditor({
  buffer,
  start,
  end,
  onChange,
}: {
  buffer: AudioBuffer;
  start: number;
  end: number;
  onChange: (range: PreviewSegment) => void;
}) {
  const duration = buffer.duration;
  const minLen = Math.min(0.5, duration);
  const waveform = useMemo(() => buildWaveform(buffer, 600), [buffer]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef(0);
  const playingRef = useRef(false);
  const currentRef = useRef(start);
  const startedAtRef = useRef(0);
  const offsetRef = useRef(start);
  const loopRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(start);
  const [loopAb, setLoopAb] = useState(true);

  const updateCurrent = (value: number) => {
    currentRef.current = value;
    setCurrent(value);
  };

  const stopSource = () => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    const src = srcRef.current;
    srcRef.current = null;
    playingRef.current = false;
    loopRef.current = false;
    setPlaying(false);
    if (src) {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
      src.disconnect();
    }
  };

  useEffect(
    () => () => {
      stopSource();
      void ctxRef.current?.close();
      ctxRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!playingRef.current) updateCurrent(start);
  }, [start]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !waveform) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#0b121b";
    g.fillRect(0, 0, w, h);

    const count = waveform.data.length / 2;
    g.strokeStyle = "#35566f";
    g.lineWidth = 2;
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5) / count) * w;
      const min = waveform.data[i * 2];
      const max = waveform.data[i * 2 + 1];
      g.beginPath();
      g.moveTo(x, h / 2 - max * h * 0.45);
      g.lineTo(x, h / 2 - min * h * 0.45);
      g.stroke();
    }

    const total = Math.max(duration, 0.001);
    const x0 = Math.max(0, Math.min(w, (start / total) * w));
    const x1 = Math.max(0, Math.min(w, (end / total) * w));
    g.fillStyle = "rgba(80, 174, 255, 0.22)";
    g.fillRect(x0, 0, x1 - x0, h);
    g.fillStyle = "#5fb4ff";
    g.fillRect(x0, 0, 2, h);
    g.fillRect(Math.max(0, x1 - 2), 0, 2, h);
  }, [waveform, start, end, duration]);

  const livePosition = () => {
    const ctx = ctxRef.current;
    if (!ctx || !playingRef.current) return currentRef.current;
    const elapsed = ctx.currentTime - startedAtRef.current;
    if (!loopRef.current) {
      return Math.min(duration, offsetRef.current + elapsed);
    }
    const length = end - start;
    let relative = (offsetRef.current - start + elapsed) % length;
    if (relative < 0) relative += length;
    return Math.min(end, Math.max(start, start + relative));
  };

  const pause = () => {
    if (playingRef.current) updateCurrent(livePosition());
    stopSource();
  };

  const startNode = (ctx: AudioContext, rawPos: number, wantLoop: boolean) => {
    stopSource();
    const pos = Math.max(0, Math.min(duration, rawPos));
    const canLoop = wantLoop && end > start && pos >= start && pos < end;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = canLoop;
    if (canLoop) {
      node.loopStart = start;
      node.loopEnd = end;
    }
    node.connect(ctx.destination);
    node.start(0, Math.min(pos, Math.max(0, duration - 0.001)));
    srcRef.current = node;
    playingRef.current = true;
    loopRef.current = canLoop;
    setPlaying(true);
    startedAtRef.current = ctx.currentTime;
    offsetRef.current = pos;
    const tick = () => {
      const c = ctxRef.current;
      if (!c || !playingRef.current) return;
      const elapsed = c.currentTime - startedAtRef.current;
      if (loopRef.current) {
        const length = end - start;
        let relative = (offsetRef.current - start + elapsed) % length;
        if (relative < 0) relative += length;
        const next = start + relative;
        updateCurrent(next >= end ? start : next);
      } else {
        const next = offsetRef.current + elapsed;
        if (next >= duration) {
          updateCurrent(duration);
          stopSource();
          return;
        }
        updateCurrent(next);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  };

  const play = async () => {
    let ctx = ctxRef.current;
    if (!ctx) {
      ctx = new AudioContext();
      ctxRef.current = ctx;
    }
    if (ctx.state === "suspended") await ctx.resume();
    let pos = currentRef.current;
    if (pos >= duration - 0.001) pos = 0;
    startNode(ctx, pos, loopAb);
  };

  const seekPos = (value: number) => {
    const pos = Math.max(0, Math.min(duration, value));
    if (playingRef.current) {
      if (pos >= duration - 0.001) {
        updateCurrent(duration);
        stopSource();
        return;
      }
      const ctx = ctxRef.current;
      if (ctx) {
        startNode(ctx, pos, loopAb);
        return;
      }
    }
    updateCurrent(pos);
  };

  const changeLoop = (checked: boolean) => {
    setLoopAb(checked);
    if (playingRef.current) {
      const ctx = ctxRef.current;
      if (ctx) startNode(ctx, livePosition(), checked);
    }
  };

  const commit = (next: PreviewSegment) => {
    stopSource();
    updateCurrent(next.start);
    onChange(next);
  };

  const setStartFromCurrent = () => {
    const limit = Math.max(0, end - minLen);
    commit({ start: Math.min(livePosition(), limit), end });
  };

  const setEndFromCurrent = () => {
    const floor = Math.min(duration, start + minLen);
    commit({ start, end: Math.max(livePosition(), floor) });
  };

  return (
    <div className="previewseg">
      <canvas ref={canvasRef} className="previewseg__wave" width={1200} height={160} />
      <div className="previewseg__meta">
        <span>A {fmt(start * 1000)}</span>
        <span>试听位置 {fmt(current * 1000)}</span>
        <span>B {fmt(end * 1000)}</span>
      </div>
      <div className="previewseg__controls">
        <button
          className="btn btn--primary"
          title="从当前位置播放；勾选 AB 循环且当前位置在 A-B 内时循环"
          onClick={() => (playing ? pause() : void play())}
        >
          {playing ? "暂停" : "播放"}
        </button>
        <label
          className="previewseg__check"
          title="当前位置在 A-B 内时循环；拖到范围外或取消勾选则普通播放"
        >
          <input
            type="checkbox"
            checked={loopAb}
            onChange={(e) => changeLoop(e.target.checked)}
          />
          AB 循环
        </label>
        <button className="btn" onClick={setStartFromCurrent}>
          将当前时间设为开始点
        </button>
        <button className="btn" onClick={setEndFromCurrent}>
          将当前时间设为结束点
        </button>
      </div>
      <label className="previewseg__slider">
        <span>进度</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={current}
          onChange={(e) => seekPos(Number(e.target.value))}
        />
      </label>
      <label className="previewseg__slider">
        <span>开始点</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={start}
          onChange={(e) => {
            const value = Math.min(Number(e.target.value), Math.max(0, end - minLen));
            commit({ start: value, end });
          }}
        />
      </label>
      <label className="previewseg__slider">
        <span>结束点</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={end}
          onChange={(e) => {
            const value = Math.max(Number(e.target.value), Math.min(duration, start + minLen));
            commit({ start, end: value });
          }}
        />
      </label>
    </div>
  );
}

export function PreviewDialog({
  buffer,
  start,
  end,
  title = "设置预览时段",
  onClose,
  onConfirm,
}: {
  buffer: AudioBuffer;
  start: number;
  end: number;
  title?: string;
  onClose: () => void;
  onConfirm: (range: PreviewSegment) => void;
}) {
  const [range, setRange] = useState<PreviewSegment>(() => ({ start, end }));
  return (
    <Modal
      title={title}
      sub="AB 循环可在试听时开关；导出时会按这个范围生成 pre"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn btn--primary" onClick={() => onConfirm(range)}>
            应用
          </button>
        </>
      }
    >
      <PreviewRangeEditor
        buffer={buffer}
        start={range.start}
        end={range.end}
        onChange={setRange}
      />
    </Modal>
  );
}

export function BusyOverlay({ text }: { text: string }) {
  return (
    <div className="scrim">
      <div className="dialog dialog--busy">
        <p>{text}</p>
      </div>
    </div>
  );
}

export function ExportDialog({
  songName,
  issues,
  onClose,
  onExport,
}: {
  songName: string;
  issues: { level: "error" | "warn"; text: string }[];
  onClose: () => void;
  onExport: () => void;
}) {
  const errors = issues.filter((i) => i.level === "error");
  const warns = issues.filter((i) => i.level === "warn");
  return (
    <Modal
      title="导出 .rb 谱面"
      sub="复用音频与图片，重新生成 note_* 与 info"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">导出后可直接推到 Documents/rb 导入</span>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn btn--primary" disabled={errors.length > 0} onClick={onExport}>
            导出
          </button>
        </>
      }
    >
      <div className="fgroup">
        <span className="flabel">导出前校验</span>
        {issues.length === 0 ? (
          <p className="hint">没有发现问题 ✓</p>
        ) : (
          <ul className="issues">
            {errors.map((i, k) => (
              <li key={`e${k}`} className="issues__item is-error">
                ✕ {i.text}
              </li>
            ))}
            {warns.slice(0, 8).map((i, k) => (
              <li key={`w${k}`} className="issues__item is-warn">
                ! {i.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="form form--2">
        <label className="frow frow--wide">
          <span className="flabel">文件名</span>
          <input className="finput" readOnly value={`${songName}.rb`} />
        </label>
      </div>
      <div className="fgroup">
        <span className="flabel">会写回的条目</span>
        <p className="hint">
          note_bas / note_med / note_har（三难度）、info、bgm / pre（编辑器重新编码的音频与预览段）、
          artwork / artwork2x（如果换过封面）；其余条目（title_*、artist_*）原样复制。
        </p>
      </div>
    </Modal>
  );
}
