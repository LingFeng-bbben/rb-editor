import { memo } from "react";
import type { Placement } from "../placement";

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
  theme,
  onTheme,
  linkStyle,
  onLinkStyle,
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
  theme: "dark" | "light";
  onTheme: () => void;
  linkStyle: { straight: boolean; arrow: boolean };
  onLinkStyle: (patch: Partial<{ straight: boolean; arrow: boolean }>) => void;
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
          选择：拖框选音符（Shift 追加），Ctrl+C / Ctrl+V 复制粘贴
          <br />
          音符：点一下放单音符，按住向下拖成长按
          <br />
          slide：拖出轨迹；BPM：点空白新增、拖动已有线改时间、右键删线
          <br />
          反射目标：先点源，再点目标
          <br />
          chain：框选（同轨；随机音符会被收拢到同一轨），右键拆链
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
        <p className="hint">Ctrl+C 复制、Ctrl+V 粘贴到播放头；Delete 删除选中</p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">轨道</h3>
        <div onClick={() => onPlace({ random: !place.random })}>
          <Check on={place.random} label="随机轨道" hint="position = 0xFFFF，开局由客户端分配" />
        </div>
        <button className="mini-btn" onClick={onReshuffle}>
          重新随机
        </button>
        <p className="hint">只有普通入场（voFlag 2）能随机；勾选随机会自动取消“直着下落”</p>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">飞行时间</h3>
        <div className="num">
          <input
            type="number"
            step={100}
            value={place.fly}
            onChange={(e) => onPlace({ fly: Math.max(100, Math.round(Number(e.target.value) || 0)) })}
          />
          <span>ms</span>
        </div>
        <div className="chips">
          {[1800, 2400, 3000].map((v) => (
            <span
              key={v}
              className={`chip ${v === place.fly ? "is-on" : ""}`}
              onClick={() => onPlace({ fly: v })}
            >
              {v}
            </span>
          ))}
        </div>
      </section>

      <section className="tb__section">
        <h3 className="tb__title">入场</h3>
        <div className="chk-row" onClick={() => onPlace({ vo: !place.vo })}>
          <Check on={!place.vo} label="直着下落（voFlag = 0）" />
        </div>
        <p className="hint">
          勾选 = 直着下落（voFlag 0，心形贴图，必须固定轨道）；
          <br />
          不勾选 = 普通入场（voFlag 2，圆贴图，可随机）
        </p>
      </section>

      <section className="tb__section tb__section--last">
        <h3 className="tb__title">显示</h3>
        <div onClick={() => onShowGrid(!showGrid)}>
          <Check on={showGrid} label="小节线 / 量化线" />
        </div>
        <div onClick={() => onHitSound(!hitSound)}>
          <Check on={hitSound} label="判定线打击音" />
        </div>
        <div onClick={onTheme}>
          <Check on={theme === "light"} label="亮色主题" />
        </div>
        <div onClick={() => onLinkStyle({ straight: !linkStyle.straight })}>
          <Check on={linkStyle.straight} label="反射连线用直线" />
        </div>
        <div onClick={() => onLinkStyle({ arrow: !linkStyle.arrow })}>
          <Check on={linkStyle.arrow} label="反射连线带箭头" />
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
