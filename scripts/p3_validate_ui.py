import io

# ---------- App：导出前校验结果传给对话框 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'import { exportPackage } from "./rb/exportRb";',
    'import { exportPackage } from "./rb/exportRb";\nimport { hasError, validateChart, type Issue } from "./rb/validate";',
)

# 导出时先校验
s = s.replace(
    """  const doExport = useCallback(() => {
    const p = pkgRef.current;
    if (!p) {""",
    """  const exportIssues = useCallback((): Issue[] => {
    const charts = collectCharts();
    const issues: Issue[] = [];
    for (const d of DIFFS) {
      const c = charts[d];
      if (!c.notes.length) continue;
      for (const i of validateChart(c)) issues.push({ ...i, text: `${d}：${i.text}` });
    }
    return issues;
  }, [collectCharts]);

  const doExport = useCallback(() => {
    const p = pkgRef.current;
    if (!p) {""",
)

s = s.replace(
    """    const key = p.keyName === "K1" ? K1 : K2;""",
    """    if (hasError(exportIssues())) {
      alert("谱面还有错误，先修掉再导出（导出对话框里能看到清单）");
      return;
    }
    const key = p.keyName === "K1" ? K1 : K2;""",
)

# 传给导出对话框
s = s.replace(
    """        <ExportDialog
          songName={songName()}""",
    """        <ExportDialog
          issues={exportIssues()}
          songName={songName()}""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- ExportDialog：显示校验清单 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Dialogs.tsx"
t = io.open(p2, encoding="utf-8").read()
t = t.replace(
    """export function ExportDialog({
  songName,
  onClose,
  onExport,
}: {
  songName: string;
  onClose: () => void;
  onExport: () => void;
}) {""",
    """export function ExportDialog({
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
  const warns = issues.filter((i) => i.level === "warn");""",
)
t = t.replace(
    """          <button className="btn btn--primary" onClick={onExport}>
            导出
          </button>
        </>
      }
    >
      <div className="form form--2">""",
    """          <button className="btn btn--primary" disabled={errors.length > 0} onClick={onExport}>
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

      <div className="form form--2">""",
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ---------- CSS ----------
p3 = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
c = io.open(p3, encoding="utf-8").read()
if ".issues__item" not in c:
    c = c.rstrip() + """

/* 导出前校验清单 */
.issues {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  max-height: 140px;
  overflow: auto;
}
.issues__item {
  font-size: 11px;
  line-height: 1.7;
  font-family: var(--mono);
}
.issues__item.is-error {
  color: #ff8095;
}
.issues__item.is-warn {
  color: #ffcc7a;
}
"""
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)
print("export validation wired")
