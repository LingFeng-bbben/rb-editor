import { useEffect, useRef, useState, type ReactNode } from "react";
import type { RbInfo } from "../rb/package";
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

export function SongInfoDialog({
  info,
  duration,
  onClose,
  onSave,
}: {
  info: Partial<RbInfo>;
  duration: number;
  onClose: () => void;
  onSave: (info: Partial<RbInfo>) => void;
}) {
  const [v, setV] = useState<Partial<RbInfo>>(() => ({ ...info }));
  const set = (patch: Partial<RbInfo>) => setV((prev) => ({ ...prev, ...patch }));
  const setLevel = (k: "basic" | "medium" | "hard", n: number) =>
    setV((prev) => ({ ...prev, levels: { ...(prev.levels ?? { basic: 0, medium: 0, hard: 0 }), [k]: n } }));

  const field = (label: string, value: string, onChange: (s: string) => void, wide = false) => (
    <label className={`frow ${wide ? "frow--wide" : ""}`}>
      <span className="flabel">{label}</span>
      <input className="finput" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
  const num = (label: string, value: number | undefined, onChange: (n: number) => void) => (
    <label className="frow">
      <span className="flabel">{label}</span>
      <input
        className="finput"
        type="number"
        value={value ?? 0}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
      />
    </label>
  );

  return (
    <Modal
      title="歌曲信息"
      sub="写入 info 条目；ID 与文件名前缀必须一致"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">曲名 / 作者名里的 &amp;、&lt; 会自动转义</span>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn btn--primary" onClick={() => onSave(v)}>
            确定
          </button>
        </>
      }
    >
      <div className="form">
        {num("歌曲 ID", v.id, (n) => set({ id: n }))}
        {field("曲名", v.title ?? "", (x) => set({ title: x }))}
        {field("曲名读音", v.titleHira ?? "", (x) => set({ titleHira: x }))}
        {field("曲名罗马字", v.titleRoman ?? "", (x) => set({ titleRoman: x }))}
        {field("作者名", v.artist ?? "", (x) => set({ artist: x }))}
        {field("作者读音", v.artistHira ?? "", (x) => set({ artistHira: x }))}
        {field("作者罗马字", v.artistRoman ?? "", (x) => set({ artistRoman: x }))}
        {num("最低 BPM", v.bpmMin, (n) => set({ bpmMin: n }))}
        {num("最高 BPM", v.bpmMax, (n) => set({ bpmMax: n }))}
        {num("难度 Basic", v.levels?.basic, (n) => setLevel("basic", n))}
        {num("难度 Medium", v.levels?.medium, (n) => setLevel("medium", n))}
        {num("难度 Hard", v.levels?.hard, (n) => setLevel("hard", n))}
      </div>
      <p className="hint">
        读音 / 罗马字留空时客户端回退到曲名。当前 bgm 时长 {fmt(duration)}。
      </p>
    </Modal>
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
  const inputRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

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
      sub="写入 artwork / artwork2x 条目"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">导出时自动中心裁切成 512 / 1024 两张 PNG</span>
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
      <div className="cover">
        <div
          className="dropzone"
          onClick={() => inputRef.current?.click()}
          style={{ cursor: "pointer" }}
        >
          {preview ? (
            <img src={preview} alt="封面" style={{ maxWidth: 220, maxHeight: 220, borderRadius: 8 }} />
          ) : (
            <div className="dropzone__thumb" />
          )}
          <span>点击选择图片</span>
          <em>PNG / JPG</em>
        </div>
        <p className="hint">选中后会立刻预览，点“应用”写入工程。</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void pick(f);
            e.target.value = "";
          }}
        />
      </div>
    </Modal>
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
          note_bas / note_med / note_har（三难度）、info、bgm（没有原条目时用解码后的音频重新加密）、
          artwork / artwork2x（如果换过封面）；其余条目（pre、title_*、artist_*）原样复制。
        </p>
      </div>
    </Modal>
  );
}
