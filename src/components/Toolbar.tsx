import { memo } from "react";
import {
  MAX_NUM,
  SPEED_DENS,
  formatNum,
  fractionToBeats,
  fractionToMs,
  type Placement,
} from "../placement";

export type Tool = "select" | "note" | "slide" | "bpm" | "reflect" | "chain" | "speed";

export const QUANTS = [2, 3, 4, 6, 8, 12, 16, 24, 32, 64, 128];

const TOOLS: { id: Tool; label: string; tip: string }[] = [
  {
    id: "select",
    label: "选择",
    tip: "选择：框选音符，Shift 追加；Ctrl+C / Ctrl+V 复制粘贴到播放头",
  },
  {
    id: "note",
    label: "音符",
    tip: "音符：点击放置，按住向下拖成长按",
  },
  {
    id: "slide",
    label: "Slide",
    tip: "Slide：点主轨生成头，再点追加拐点，右键确认生成；非创建状态右键删节点（含头）",
  },
  {
    id: "bpm",
    label: "BPM 变化",
    tip: "BPM 变化：点空白新增，拖动已有线改时间，右键删除",
  },
  {
    id: "reflect",
    label: "反射目标",
    tip: "反射目标：先点源音符，再点目标",
  },
  {
    id: "chain",
    label: "Chain",
    tip: "Chain：框选（成员必须同轨），右键拆链",
  },
  {
    id: "speed",
    label: "下落速度",
    tip: "下落速度：按住音符拖动，向右/上拖增加、向左/下拖减小；每 40px 改 0.5 个绿字数值",
  },
];

/** 放置工具栏图标（统一 24 网格、描边风格） */
function ToolIcon({ tool }: { tool: Tool }) {
  const common = {
    width: 15,
    height: 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (tool) {
    case "select":
      return (
        <svg {...common}>
          <path d="M5 3l6 17 2.4-6.6L20 11z" />
        </svg>
      );
    case "note":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.5" />
          <circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none" />
        </svg>
      );
    case "slide":
      return (
        <svg {...common}>
          <path d="M4 19L19 6" />
          <path d="M15 6h4v4" />
          <circle cx="4" cy="19" r="1.7" fill="currentColor" stroke="none" />
        </svg>
      );
    case "bpm":
      return (
        <svg {...common}>
          <path d="M9 3h6l4 18H5L9 3z" />
          <path d="M12 7l4 9" />
        </svg>
      );
    case "reflect":
      return (
        <svg {...common}>
          <circle cx="5" cy="12" r="2.5" />
          <path d="M8 12h8" />
          <path d="M13.5 9l3 3-3 3" />
        </svg>
      );
    case "chain":
      return (
        <svg {...common}>
          <path d="M9 17H7A5 5 0 0 1 7 7h2" />
          <path d="M15 7h2a5 5 0 1 1 0 10h-2" />
          <path d="M8 12h8" />
        </svg>
      );
    case "speed":
      return (
        <svg {...common}>
          <path d="M4 16a8 8 0 1 1 16 0" />
          <path d="M12 16l4.5-5.5" />
          <circle cx="12" cy="16" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

function Check({ on, label }: { on: boolean; label: string }) {
  return (
    <div className="chk">
      <span className={`chk__box ${on ? "is-on" : ""}`}>{on && "✓"}</span>
      <span className="chk__text">{label}</span>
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
  bothSides,
  onBothSides,
  onAutoReflect,
  bpm,
  selectedSpeed,
  showRandom,
  onShowRandom,
  splitTop,
  onSplitTop,
  zoom,
  onZoom,
  showGrid,
  onShowGrid,
  musicVol,
  onMusicVol,
  hitVol,
  onHitVol,
}: {
  quant: number;
  onQuant: (q: number) => void;
  tool: Tool;
  onTool: (t: Tool) => void;
  onReshuffle: () => void;
  place: Placement;
  onPlace: (patch: Partial<Placement>) => void;
  /** 音符工具放置时同时在 1P / 2P 各放一颗 */
  bothSides: boolean;
  onBothSides: (v: boolean) => void;
  /** 自动配对当前难度的反射目标 */
  onAutoReflect: () => void;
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
  /** 用绿色虚线圆环表示随机音符 */
  showRandom: boolean;
  onShowRandom: (v: boolean) => void;
  /** 轨道排列改为 TOP 0123 TOP 456 TOP */
  splitTop: boolean;
  onSplitTop: (v: boolean) => void;
  zoom: number;
  onZoom: (dir: number) => void;
  showGrid: boolean;
  onShowGrid: (v: boolean) => void;
  /** 音乐 / 打击音音量，0–1 */
  musicVol: number;
  onMusicVol: (v: number) => void;
  hitVol: number;
  onHitVol: (v: number) => void;
}) {
  const mixed = selectedSpeed?.mixed ?? false;
  // 分子按当前分音换算（选中音符 = 它们各自的值；没选中 = 面板设置）
  const numValue: number | "" = mixed ? "" : (selectedSpeed?.num ?? place.num);
  const speedHint = selectedSpeed
    ? selectedSpeed.mixed
      ? `选中 ${selectedSpeed.count} 个音符：多值`
      : `选中 ${selectedSpeed.count} 个音符 · ${formatNum(selectedSpeed.beats)} 拍 · 约 ${Math.round(selectedSpeed.ms)} ms`
    : `${formatNum(fractionToBeats(place.num, place.den))} 拍 · 约 ${fractionToMs(place.num, place.den, bpm)} ms（BPM ${bpm}）`;
  const speedTip = `${speedHint}。分子 = 当前分音下的个数（分音 4 时 5 = 5 拍）`;

  return (
    <aside className="tb">
      <section className="tb__section">
        <h3 className="tb__title" title="小节线按 4/4 显示，细分线随量化变化">
          量化
        </h3>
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
      </section>

      <section className="tb__section">
        <h3 className="tb__title" title="放置工具">
          放置
        </h3>
        <div className="seg seg--grid">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className={`seg__btn ${tool === t.id ? "is-on" : ""}`}
              onClick={() => onTool(t.id)}
              title={t.tip}
            >
              <ToolIcon tool={t.id} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <div className="tb__divider" />
        <div
          className="chk-row"
          onClick={() => onBothSides(!bothSides)}
          title="音符 / 长按工具：在 1P 与 2P 的同一轨道、同一时间各放一颗（Slide 不适用）"
        >
          <Check on={bothSides} label="同时放置 1P / 2P" />
        </div>
        <button
          className="mini-btn"
          onClick={onAutoReflect}
          title="自动配对当前难度的反射目标：在另一侧按目标当前下落时间查找普通音符作为源；匹配后把目标下落时间改为与源的命中时间差。只重算非 Slide 目标，可撤销。"
        >
          自动配对反射
        </button>
      </section>

      <section className="tb__section">
        <h3
          className="tb__title"
          title="随机轨道：position = 0xFFFF，开局由客户端分配；只有主轨的普通入场能随机，上排（TOP）永远是固定轨"
        >
          轨道
        </h3>
        <div
          className={`tb__row ${tool === "slide" ? "is-disabled" : ""}`}
          onClick={() => {
            if (tool !== "slide") onPlace({ random: !place.random });
          }}
          title={
            tool === "slide"
              ? "Slide 固定轨道，不能随机（开关保留给其它工具）"
              : "随机轨道（position = 0xFFFF）：开局由客户端分配；只有普通入场能随机；上排（TOP）永远是固定轨"
          }
        >
          <Check on={place.random} label="随机轨道" />
        </div>
        <button
          className="mini-btn"
          onClick={onReshuffle}
          title="按当前随机种子重新分配随机音符的轨道（上排不变）"
        >
          重新随机
        </button>
      </section>

      <section className="tb__section">
        <h3 className="tb__title" title={speedTip}>
          下落
        </h3>
        <div className="tb__sub">下落速度</div>
        <div
          className="speed"
          title="分子 / 分音（分母 3、4、6、8、16）；分子 = 当前分音下的个数"
        >
          <input
            className="speed__input"
            type="number"
            min={1}
            max={MAX_NUM}
            step={1}
            value={numValue}
            placeholder={mixed ? "多值" : undefined}
            title="分子：当前分音下的个数（分音 4 时 5 = 5 拍）"
            onChange={(e) => {
              const v = Math.floor(Number(e.target.value));
              if (Number.isFinite(v) && v >= 1) onPlace({ num: Math.min(MAX_NUM, v) });
            }}
          />
          <span className="speed__slash">/</span>
          <select
            className="speed__select"
            value={place.den}
            title="分音（分母）：3 / 4 / 6 / 8 / 16"
            onChange={(e) => onPlace({ den: Number(e.target.value) })}
          >
            {SPEED_DENS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="tb__divider" />
        <div
          className="chk-row"
          onClick={() => onPlace({ vo: !place.vo })}
          title="勾选 = 直着下落（voFlag 0，心形，固定轨）；不勾选 = 普通入场（voFlag 2，圆，可随机）"
        >
          <Check on={!place.vo} label="直着下落（VO）" />
        </div>
      </section>

      <section className="tb__section">
        <h3 className="tb__title" title="显示选项">
          显示
        </h3>
        <div onClick={() => onShowGrid(!showGrid)} title="显示小节线与量化细分线">
          <Check on={showGrid} label="小节线 / 量化线" />
        </div>
        <div
          onClick={() => onShowRandom(!showRandom)}
          title="用绿色虚线圆环标记随机轨道的音符"
        >
          <Check on={showRandom} label="用绿色虚线表示随机音符" />
        </div>
        <div
          onClick={() => onSplitTop(!splitTop)}
          title="将轨道排列改为 TOP 0123 TOP 456 TOP"
        >
          <Check on={splitTop} label="TOP 0123 TOP 456 TOP" />
        </div>
      </section>

      <section className="tb__section">
        <h3 className="tb__title" title="音乐 / 打击音音量（编辑器设置，不写进谱面）">
          音量
        </h3>
        <label className="vol" title="音乐音量">
          <span className="vol__label">音乐</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(musicVol * 100)}
            onChange={(e) => onMusicVol(Number(e.target.value) / 100)}
          />
          <b className="vol__value">{Math.round(musicVol * 100)}%</b>
        </label>
        <label className="vol" title="判定线打击音音量">
          <span className="vol__label">打击音</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(hitVol * 100)}
            onChange={(e) => onHitVol(Number(e.target.value) / 100)}
          />
          <b className="vol__value">{Math.round(hitVol * 100)}%</b>
        </label>
      </section>

      <footer className="tb__foot">
        <span>缩放</span>
        <div className="zoom">
          <button onClick={() => onZoom(-1)} title="缩小">
            −
          </button>
          <b title="缩放比例（25%–400%）">{Math.round(zoom * 100)}%</b>
          <button onClick={() => onZoom(1)} title="放大">
            ＋
          </button>
        </div>
      </footer>
    </aside>
  );
}

export default memo(Toolbar);
