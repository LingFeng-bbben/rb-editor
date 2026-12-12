import type { ReactNode } from "react";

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

function Row({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <label className={`frow ${wide ? "frow--wide" : ""}`}>
      <span className="flabel">{label}</span>
      <input className="finput" defaultValue={value} />
    </label>
  );
}

export function SongInfoDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="歌曲信息"
      sub="写入 info 条目；ID 与文件名前缀必须一致"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">曲名 / 作者名里的 &amp;、&lt; 会自动转义</span>
          <button className="btn">取消</button>
          <button className="btn btn--primary">确定</button>
        </>
      }
    >
      <div className="form">
        <Row label="曲目 ID" value="500999030" />
        <Row label="曲名" value="テスト・チャート" />
        <Row label="曲名读音" value="てすと・ちゃーと" />
        <Row label="曲名罗马字" value="" />
        <Row label="作者名" value="bbben" />
        <Row label="作者读音" value=" " />
        <Row label="作者罗马字" value="" />
        <Row label="初始 BPM" value="175" />
        <Row label="最低 / 最高 BPM" value="175 / 175" />
        <Row label="难度 Basic" value="4" />
        <Row label="难度 Medium" value="8" />
        <Row label="难度 Hard" value="11" />
        <Row label="时长（读自 bgm）" value="01:58.412" wide />
      </div>
      <p className="hint">读音 / 罗马字留空时客户端回退到曲名，日文曲名建议填平假名。</p>
    </Modal>
  );
}

export function CoverDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="设置封面"
      sub="artwork / artwork2x / title_* / artist_* 都从这张图生成"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">输出 512 × 512 PNG，@2x 自动出 1024</span>
          <button className="btn">取消</button>
          <button className="btn btn--primary">应用</button>
        </>
      }
    >
      <div className="cover">
        <div className="dropzone">
          <div className="dropzone__thumb" />
          <span>拖入图片</span>
          <em>或点击选择 · PNG / JPG</em>
        </div>
        <div className="cropwrap">
          <div className="crop">
            <div className="crop__img" />
            <div className="crop__grid" />
            <span className="crop__h crop__h--tl" />
            <span className="crop__h crop__h--tr" />
            <span className="crop__h crop__h--bl" />
            <span className="crop__h crop__h--br" />
          </div>
          <div className="checkline">
            <span className="chk__box is-on">✓</span> 自动居中裁成正方形
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function PreviewDialog({ onClose }: { onClose: () => void }) {
  const bars = Array.from({ length: 96 }, (_, i) => {
    const v = Math.abs(Math.sin(i * 0.31) * Math.cos(i * 0.07)) * 0.85 + 0.15;
    return Math.round(v * 100) / 100;
  });
  return (
    <Modal
      title="设置预览时段"
      sub="生成 pre 条目（约 10 秒的试听片段）"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">建议从副歌或前奏之后开始</span>
          <button className="btn">取消</button>
          <button className="btn btn--primary">确定</button>
        </>
      }
    >
      <div className="wave">
        {bars.map((b, i) => (
          <span
            key={i}
            className={`wave__bar ${i > 26 && i < 50 ? "is-in" : ""}`}
            style={{ height: `${Math.max(6, b * 100)}%` }}
          />
        ))}
        <div className="wave__sel" style={{ left: "27%", width: "25%" }} />
      </div>
      <div className="timerow">
        <Row label="开始" value="00:32.000" />
        <Row label="结束" value="00:42.000" />
        <div className="frow">
          <span className="flabel">时长</span>
          <span className="fstatic">10.000 s</span>
        </div>
      </div>
    </Modal>
  );
}

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const entries = [
    "info",
    "note_bas",
    "note_med",
    "note_har",
    "bgm",
    "pre",
    "artwork",
    "artwork2x",
    "title_b",
    "title_b2x",
    "title_w",
    "title_w2x",
    "artist_b",
    "artist_b2x",
    "artist_w",
    "artist_w2x",
  ];
  return (
    <Modal
      title="导出 .rb 谱面"
      sub="打包成客户端可导入的歌曲包"
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__note">导出后可直接推到 Documents/rb 导入</span>
          <button className="btn">取消</button>
          <button className="btn btn--primary">导出</button>
        </>
      }
    >
      <div className="form form--2">
        <Row label="文件名" value="500999030_テスト・チャート.rb" wide />
      </div>

      <div className="fgroup">
        <span className="flabel">加密 key</span>
        <div className="radios">
          <label className="radio is-on">
            <i /> Konami（默认）
            <em>K1 / K2 按条目自动分配</em>
          </label>
          <label className="radio">
            <i /> 自定义
          </label>
        </div>
        <input className="finput finput--mono" defaultValue="" placeholder="输入任意字符串，MD5 派生 64 位密钥" />
      </div>

      <div className="fgroup">
        <span className="flabel">谱面版本</span>
        <div className="radios radios--inline">
          <label className="radio is-on">
            <i /> 13
          </label>
          <label className="radio">
            <i /> 14（含 slide）
          </label>
          <label className="radio">
            <i /> 自动
          </label>
        </div>
      </div>

      <div className="entries">
        <span className="flabel">打包条目 · 16</span>
        <div className="entries__grid">
          {entries.map((e) => (
            <span key={e} className="entry">
              <i /> {e}
            </span>
          ))}
        </div>
      </div>
    </Modal>
  );
}
