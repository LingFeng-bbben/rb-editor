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
  | "cover";

export type Difficulty = "Basic" | "Medium" | "Hard";

const MENUS: { label: string; items: { cmd: Command; label: string; hint?: string }[] }[] = [
  {
    label: "文件",
    items: [
      { cmd: "new", label: "新建工程", hint: "Ctrl+N" },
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
    ],
  },
];

const DIFFS: Difficulty[] = ["Basic", "Medium", "Hard"];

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
              {m.label}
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
                    <span>{it.label}</span>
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
          Github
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
