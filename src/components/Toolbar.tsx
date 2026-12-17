import { memo } from "react";
import {
  MAX_DEN,
  MAX_NUM,
  formatNum,
  fractionToBeats,
  fractionToMs,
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
  selectedSpeed,
  showSpeed,
  onShowSpeed,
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
  /** 选中音符的下落时间汇总；null = 没选中 */
  selectedSpeed: {
    num: number;
    den: number;
    beats: number;
    ms: number;
    mixed: boolean;
    count: number;
  } | null;
  showSpeed: boolean;
  onShowSpeed: (v: boolean) => void;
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
  const mixed = selectedSpeed?.mixed ?? false;
  const numValue: number | "" = mixed ? "" : (selectedSpeed?.num ?? place.num);
  const denValue: number | "" = mixed ? "" : (selectedSpeed?.den ?? place.den);
  const speedHint = selectedSpeed
    ? selectedSpeed.mixed
      ? `选中 ${selectedSpeed.count} 个音符：多值`
      : `选中 ${selectedSpeed.count} 个音符 · ${formatNum(selectedSpeed.beats)} 拍 · 约 ${Math.round(selectedSpeed.ms)} ms`
    : `${formatNum(fractionToBeats(place.num, place.den))} 拍 · 约 ${fractionToMs(place.num, place.den, bpm)} ms（BPM ${bpm}）`;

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
        <div className="speed">
          <input
            className="speed__input"
            type="number"
            min={1}
            max={MAX_NUM}
            step={1}
            value={numValue}
            placeholder={mixed ? "多值" : undefined}
            title="分子：n 个 1/d 音符"
            onChange={(e) => {
              const v = Math.floor(Number(e.target.value));
              if (Number.isFinite(v) && v >= 1) onPlace({ num: Math.min(MAX_NUM, v) });
            }}
          />
          <span className="speed__slash">/</span>
          <input
            className="speed__input"
            type="number"
            min={1}
            max={MAX_DEN}
            step={1}
            value={denValue}
            placeholder={mixed ? "多值" : undefined}
            title="分音（分母）：4 = 四分音符，8 = 八分音符，16 = 十六分音符……"
            onChange={(e) => {
              const v = Math.floor(Number(e.target.value));
              if (Number.isFinite(v) && v >= 1) onPlace({ den: Math.min(MAX_DEN, v) });
            }}
          />
        </div>
        <p className="hint">{speedHint}</p>
        <p className="hint">n/d = n 个 1/d 音符，如 5/4 = 5 拍、5/8 = 2.5 拍</p>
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
        <div onClick={() => onShowSpeed(!showSpeed)}>
          <Check on={showSpeed} label="显示分音" hint="在音符中间显示球速，如 5/4" />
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
