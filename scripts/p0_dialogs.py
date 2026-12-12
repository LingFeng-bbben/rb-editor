import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Dialogs.tsx"
s = io.open(p, encoding="utf-8").read()

# ---------- 歌曲信息：真实输入框 ----------
start = s.index("export function SongInfoDialog")
end = s.index("export function PreviewDialog")
new_song = '''export function SongInfoDialog({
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
        读音 / 罗马字留空时客户端回退到曲名。当前 bgm 时长 {fmtMs(duration)}。
      </p>
    </Modal>
  );
}

function fmtMs(ms: number) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const f = Math.floor(ms % 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(f).padStart(3, "0")}`;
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

  const pick = async (file: File) => {
    const b = new Uint8Array(await file.arrayBuffer());
    setBytes(b);
    setPreview(URL.createObjectURL(new Blob([b as unknown as BlobPart])));
  };

  return (
    <Modal
      title="设置封面"
      sub="写入 artwork / artwork2x 条目"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">建议 1024×1024 PNG；目前直接原样写入，不做裁剪</span>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn" onClick={() => onPick(null)}>
            清除
          </button>
          <button className="btn btn--primary" onClick={() => onPick(bytes)}>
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

'''
s = s[:start] + new_song + s[end:]

# ---------- 导出对话框：接真实按钮 ----------
start = s.index("export function ExportDialog")
end = s.index("\n}\n", s.index("</Modal>", start)) + 3
new_export = '''export function ExportDialog({
  songName,
  onClose,
  onExport,
}: {
  songName: string;
  onClose: () => void;
  onExport: () => void;
}) {
  return (
    <Modal
      title="导出 .rb 谱面"
      sub="基于当前导入的包重新打包：复用音频与图片，替换 note_* 与 info"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">导出后可直接推到 Documents/rb 导入</span>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn btn--primary" onClick={onExport}>
            导出
          </button>
        </>
      }
    >
      <div className="form form--2">
        <label className="frow frow--wide">
          <span className="flabel">文件名</span>
          <input className="finput" readOnly value={`${songName}.rb`} />
        </label>
      </div>
      <div className="fgroup">
        <span className="flabel">会写回的条目</span>
        <p className="hint">
          note_bas / note_med / note_har（三难度）、info、artwork / artwork2x（如果换过封面）；
          其余条目（bgm、pre、title_*、artist_*）原样复制。
        </p>
      </div>
    </Modal>
  );
}
'''
s = s[:start] + new_export + s[end:]

# 需要的 import
if "useRef" not in s.split("\n")[0]:
    s = s.replace('import { useState } from "react";', 'import { useRef, useState } from "react";')
if "RbInfo" not in s:
    s = s.replace('import { Modal } from', 'import type { RbInfo } from "../rb/package";\nimport { Modal } from') if "import { Modal } from" in s else s

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("dialogs rewritten")
