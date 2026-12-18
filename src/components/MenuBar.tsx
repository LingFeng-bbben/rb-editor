import { memo, useEffect, useRef, useState } from "react";

export type Command =
  | "new"
  | "import"
  | "open"
  | "save"
  | "export"
  | "undo"
  | "redo"
  | "copy"
  | "paste"
  | "song"
  | "cover"
  | "audio"
  | "preview";

export type Difficulty = "Basic" | "Medium" | "Hard";

const MENUS: { label: string; items: { cmd: Command; label: string; hint?: string }[] }[] = [
  {
    label: "文件",
    items: [
      { cmd: "new", label: "新建谱面", hint: "Ctrl+N" },
      { cmd: "import", label: "导入 .rb 谱面…", hint: "Ctrl+O" },
    { cmd: "open", label: "打开工程…", hint: "Ctrl+Shift+O" },
      { cmd: "save", label: "保存工程", hint: "Ctrl+S" },
      { cmd: "export", label: "导出 .rb 谱面…", hint: "Ctrl+E" },
    ],
  },
  {
    label: "编辑",
    items: [
      { cmd: "copy", label: "复制", hint: "Ctrl+C" },
    { cmd: "paste", label: "粘贴到播放头", hint: "Ctrl+V" },
    { cmd: "undo", label: "撤销", hint: "Ctrl+Z" },
    { cmd: "redo", label: "重做", hint: "Ctrl+Shift+Z" },
    { cmd: "song", label: "歌曲信息…" },
      { cmd: "cover", label: "设置封面…" },
      { cmd: "audio", label: "导入音乐…" },
      { cmd: "preview", label: "设置预览时段…" },
    ],
  },
];

const DIFFS: Difficulty[] = ["Basic", "Medium", "Hard"];

type MenuIconName = Command | "file" | "edit" | "github";

function MenuIcon({ name }: { name: MenuIconName }) {
  const common = {
    className: "menu__icon",
    width: 14,
    height: 14,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "file":
      return (
        <svg {...common}>
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
          <path d="M14 3v6h6" />
        </svg>
      );
    case "edit":
      return (
        <svg {...common}>
          <path d="M4 20h4L19 9l-4-4L4 16v4z" />
          <path d="M13.5 6.5l4 4" />
        </svg>
      );
    case "github":
      return (
        <svg {...common}>
          <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
        </svg>
      );
    case "new":
      return (
        <svg {...common}>
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
          <path d="M14 3v6h6" />
          <path d="M12 13v6M9 16h6" />
        </svg>
      );
    case "import":
      return (
        <svg {...common}>
          <path d="M12 3v12" />
          <path d="M8 11l4 4 4-4" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      );
    case "open":
      return (
        <svg {...common}>
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      );
    case "save":
      return (
        <svg {...common}>
          <path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
          <path d="M7 3v5h8V3" />
          <path d="M7 21v-7h10v7" />
        </svg>
      );
    case "export":
      return (
        <svg {...common}>
          <path d="M12 15V3" />
          <path d="M8 7l4-4 4 4" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      );
    case "copy":
      return (
        <svg {...common}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "paste":
      return (
        <svg {...common}>
          <rect x="8" y="2" width="8" height="4" rx="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        </svg>
      );
    case "undo":
      return (
        <svg {...common}>
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10a6 6 0 0 1 6 6v1" />
        </svg>
      );
    case "redo":
      return (
        <svg {...common}>
          <path d="M15 14l5-5-5-5" />
          <path d="M20 9H10a6 6 0 0 0-6 6v1" />
        </svg>
      );
    case "song":
      return (
        <svg {...common}>
          <path d="M9 18V5l11-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="17" cy="16" r="3" />
        </svg>
      );
    case "cover":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      );
    case "audio":
      return (
        <svg {...common}>
          <path d="M9 18V5l11-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="17" cy="16" r="3" />
          <path d="M19 3v6M16 6h6" />
        </svg>
      );
    case "preview":
      return (
        <svg {...common}>
          <path d="M4 12h16" />
          <path d="M7 12V8M17 12v4" />
          <circle cx="7" cy="7" r="2" />
          <circle cx="17" cy="17" r="2" />
          <path d="M5 19l3-4M16 8l3-4" />
        </svg>
      );
    default:
      return null;
  }
}

function MenuBar({
  onCommand,
  difficulty,
  onDifficulty,
  songTitle,
  dirty,
}: {
  onCommand: (c: Command) => void;
  difficulty: Difficulty;
  onDifficulty: (d: Difficulty) => void;
  songTitle?: string;
  dirty?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open === null) return;
    const close = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(null);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <header className="menubar" ref={barRef}>
      <div className="brand" title="RB谱面编辑器">
        <img className="brand__logo" src="/assets/parts/note_red.png" alt="RB谱面编辑器" />
      </div>

      <nav className="menus">
        {MENUS.map((m, i) => (
          <div className="menu" key={m.label}>
            <button
              className={`menu__btn ${open === i ? "is-open" : ""}`}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <MenuIcon name={i === 0 ? "file" : "edit"} />
              <span>{m.label}</span>
            </button>
            {open === i && (
              <div className="menu__panel">
                {m.items.map((it) => (
                  <button
                    key={it.cmd}
                    className="menu__item"
                    onClick={() => {
                      onCommand(it.cmd);
                      setOpen(null);
                    }}
                  >
                    <span className="menu__item-label">
                      <MenuIcon name={it.cmd} />
                      <span>{it.label}</span>
                    </span>
                    {it.hint && <span className="menu__hint">{it.hint}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        <a
          className="menu__btn menu__link"
          href="https://github.com/LingFeng-bbben/rb-editor"
          target="_blank"
          rel="noopener noreferrer"
          title="打开 GitHub 仓库"
        >
          <MenuIcon name="github" />
          <span>Github</span>
        </a>
      </nav>

      {songTitle && (
        <div className="songtitle">
          {songTitle}
          {dirty && <i className="menubar__dot" title="有未保存的修改" />}
        </div>
      )}

      <div className="diffs" role="tablist" aria-label="难度">
        {DIFFS.map((d) => (
          <button
            key={d}
            role="tab"
            aria-selected={difficulty === d}
            className={`diffs__tab ${difficulty === d ? "is-on" : ""}`}
            onClick={() => onDifficulty(d)}
          >
            {d}
          </button>
        ))}
      </div>
    </header>
  );
}

export default memo(MenuBar);
