import { useEffect, useRef, useState, type ReactNode } from "react";
import type { RbInfo } from "../rb/package";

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
  const [v, setV] = useState<Partial<RbInfo>>(() => ({ ...info }));
  const [levels, setLevels] = useState<Record<LevelKey, string>>(() => ({
    basic: levelText(info.levels?.basic),
    medium: levelText(info.levels?.medium),
    hard: levelText(info.levels?.hard),
  }));
  const set = (patch: Partial<RbInfo>) => setV((prev) => ({ ...prev, ...patch }));
  const setLevel = (k: LevelKey, raw: string) =>
    setLevels((prev) => ({ ...prev, [k]: raw }));

  const textField = (label: string, value: string, onChange: (s: string) => void) => (
    <label className="sfield">
      <span className="sfield__label">{label}</span>
      <input className="finput" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );

  const levelField = (k: LevelKey, label: string, cls: string) => (
    <label className={`sfield ${cls}`}>
      <span className="sfield__label">{label}</span>
      <input
        className="finput sfield__level"
        type="number"
        step="any"
        list="rb-level-presets"
        value={levels[k]}
        onChange={(e) => setLevel(k, e.target.value)}
        title="可直接输入任意数字；下拉列表 1–15 只是快捷选择"
      />
    </label>
  );

  const save = () =>
    onSave({
      ...v,
      bpmMin,
      bpmMax,
      levels: {
        basic: parseLevelText(levels.basic),
        medium: parseLevelText(levels.medium),
        hard: parseLevelText(levels.hard),
      },
    });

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
      <div className="songform">
        <label className="sfield">
          <span className="sfield__label">歌曲 ID</span>
          <input
            className="finput"
            type="number"
            value={v.id ?? 0}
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
        {textField("曲名", v.title ?? "", (x) => set({ title: x }))}
        {textField("曲名读音", v.titleHira ?? "", (x) => set({ titleHira: x }))}
        {textField("曲名罗马字", v.titleRoman ?? "", (x) => set({ titleRoman: x }))}
        {textField("作者名", v.artist ?? "", (x) => set({ artist: x }))}
        {textField("作者读音", v.artistHira ?? "", (x) => set({ artistHira: x }))}
        {textField("作者罗马字", v.artistRoman ?? "", (x) => set({ artistRoman: x }))}
        {levelField("basic", "难度 Basic", "sfield--basic")}
        {levelField("medium", "难度 Medium", "sfield--medium")}
        {levelField("hard", "难度 Hard", "sfield--hard")}
      </div>
      <datalist id="rb-level-presets">
        {LEVELS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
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
