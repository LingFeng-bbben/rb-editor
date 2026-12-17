import { memo } from "react";
import {
  BEAT_DIVS,
  MAX_BEATS,
  MIN_BEATS,
  beatsToMs,
  stepBeats,
  type Placement,
} from "../placement";

export type Tool = "select" | "note" | "slide" | "bpm" | "reflect" | "chain";

export const QUANTS = [2, 3, 4, 6, 8, 12, 16, 24, 32, 64, 128];

function Check({ on, label, hint }: { on: boolean; label: string; hint?: string }) {
  return (
    <div className="chk">
      <span className={`chk__box ${on ? "is-on" : ""}`}>{on && "✓"}</span>
      <span className="chk__text">
        {label}
        {hint && <em>{hint}</em>}
      </span>
    </div>
  );
}

function Toolbar({
  quant,
  onQuant,
  tool,
  onTool,
  onReshuffle,
  place,
  onPlace,
  bpm,
  zoom,
  onZoom,
  showGrid,
  onShowGrid,
  hitSound,
  onHitSound,
  selectedCount,
  onCopy,
  onPaste,
}: {
  quant: number;
  onQuant: (q: number) => void;
  tool: Tool;
  onTool: (t: Tool) => void;
  onReshuffle: () => void;
  place: Placement;
  onPlace: (patch: Partial<Placement>) => void;
  /** 当前播放头位置的 BPM（用来显示拍数对应的毫秒） */
  bpm: number;
  zoom: number;
  onZoom: (dir: number) => void;
  showGrid: boolean;
  onShowGrid: (v: boolean) => void;
  hitSound: boolean;
  onHitSound: (v: boolean) => void;
  selectedCount: number;
  onCopy: () => void;
  onPaste: () => void;
}) {

  return (
    <aside className="tb">
      <section className="tb__section">
        <h3 className="tb__title">量化</h3>
        <div className="quant">
          {QUANTS.map((q) => (
            <button
              key={q}
              className={`quant__btn ${quant === q ? "is-on" : ""}`}
              onClick={() => onQuant(q)}
            >
              1/{q}
            </button>
          ))}
        </div>
        <p className="hint">小节线按 4/4 显示，细分线随量化变化</p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">放置</h3>
        <div className="seg seg--grid">
          <button className={`seg__btn ${tool === "select" ? "is-on" : ""}`} onClick={() => onTool("select")}>
            选择
          </button>
          <button className={`seg__btn ${tool === "note" ? "is-on" : ""}`} onClick={() => onTool("note")}>
            音符
          </button>
          <button className={`seg__btn ${tool === "slide" ? "is-on" : ""}`} onClick={() => onTool("slide")}>
            slide
          </button>
          <button className={`seg__btn ${tool === "bpm" ? "is-on" : ""}`} onClick={() => onTool("bpm")}>
            BPM 变化
          </button>
          <button
            className={`seg__btn ${tool === "reflect" ? "is-on" : ""}`}
            onClick={() => onTool("reflect")}
          >
            反射目标
          </button>
          <button className={`seg__btn ${tool === "chain" ? "is-on" : ""}`} onClick={() => onTool("chain")}>
            chain
          </button>
        </div>
        <p className="hint">
          选择：框选，Shift 追加；音符：点/拖成长按
          <br />
          slide：拖轨迹；BPM：拖线改时间、右键删
          <br />
          反射：先点源再点目标；chain：框选（同轨）
        </p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">选择</h3>
        <div className="chips">
          <span
            className={`chip ${selectedCount ? "is-on" : ""}`}
            onClick={onCopy}
            title="Ctrl+C"
          >
            复制（{selectedCount}）
          </span>
          <span className="chip" onClick={onPaste} title="Ctrl+V 粘贴到播放头">
            粘贴
          </span>
        </div>
        <p className="hint">Ctrl+C 复制、Ctrl+V 粘贴到播放头</p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">轨道</h3>
        <div onClick={() => onPlace({ random: !place.random })}>
          <Check on={place.random} label="随机轨道" hint="position = 0xFFFF，开局由客户端分配" />
        </div>
        <button className="mini-btn" onClick={onReshuffle}>
          重新随机
        </button>
        <p className="hint">只有普通入场能随机；勾随机会取消直着下落</p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">下落时间</h3>
        <div className="num">
          <button
            className="num__step"
            onClick={() => onPlace({ beats: stepBeats(place.beats, -1, place.div) })}
            aria-label="减少分音步长"
          >
            −
          </button>
          <input
            type="number"
            step={1 / place.div}
            min={MIN_BEATS}
            max={MAX_BEATS}
            value={place.beats}
            onChange={(e) =>
              onPlace({
                beats: Math.max(
                  MIN_BEATS,
                  Math.min(MAX_BEATS, Math.round((Number(e.target.value) || 0) * 1000) / 1000),
                ),
              })
            }
          />
          <span>拍</span>
          <button
            className="num__step"
            onClick={() => onPlace({ beats: stepBeats(place.beats, 1, place.div) })}
            aria-label="增加分音步长"
          >
            +
          </button>
        </div>
        <div className="chips">
          {[4, 5, 6, 8].map((v) => (
            <span
              key={v}
              className={`chip ${v === place.beats ? "is-on" : ""}`}
              onClick={() => onPlace({ beats: v })}
            >
              {v} 拍
            </span>
          ))}
        </div>
        <div className="tb__sub">分音</div>
        <div className="chips">
          {BEAT_DIVS.map((d) => (
            <span
              key={d}
              className={`chip ${d === place.div ? "is-on" : ""}`}
              onClick={() => onPlace({ div: d })}
              title={`步长 1/${d} 拍`}
            >
              {d === 1 ? "1" : `1/${d}`}
            </span>
          ))}
        </div>
        <p className="hint">
          约 {beatsToMs(place.beats, bpm)} ms（BPM {bpm}）
        </p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">入场</h3>
        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={!place.vo} label="直着下落（voFlag = 0）" />
        </div>
        <p className="hint">
          勾选 = 直着下落（voFlag 0，心形，固定轨）；
          <br />
          不勾选 = 普通入场（voFlag 2，圆，可随机）
        </p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">显示</h3>
        <div onClick={() => onShowGrid(!showGrid)}>
          <Check on={showGrid} label="小节线 / 量化线" />
        </div>
        <div onClick={() => onHitSound(!hitSound)}>
          <Check on={hitSound} label="判定线打击音" />
        </div>
      </section>

      <footer className="tb__foot">
        <span>缩放</span>
        <div className="zoom">
          <button onClick={() => onZoom(-1)}>−</button>
          <b>{Math.round(zoom * 100)}%</b>
          <button onClick={() => onZoom(1)}>＋</button>
        </div>
      </footer>
    </aside>
  );
}

export default memo(Toolbar);
