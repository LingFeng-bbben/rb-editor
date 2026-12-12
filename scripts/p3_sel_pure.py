import io

# ---------- App 用 selection 纯函数 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'import { appendSlideNode, removeSlideNode } from "./slideEdit";',
    'import { appendSlideNode, removeSlideNode } from "./slideEdit";\nimport { toggleSelection, withoutIds, withoutIdsInGroups } from "./selection";',
)

s = s.replace(
    """  const selectNote = useCallback((id: string, additive: boolean) => {
    setSelected((prev) => {
      if (!additive) return prev.length === 1 && prev[0] === id ? prev : [id];
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }, []);""",
    """  const selectNote = useCallback((id: string, additive: boolean) => {
    setSelected((prev) => toggleSelection(prev, id, additive));
  }, []);""",
)

s = s.replace(
    """    touch(`rmmany:${ids.join(",")}`);
    setNotes((prev) => prev.filter((n) => !ids.includes(n.id)));
    setLinks((prev) => prev.filter((l) => !ids.includes(l.from) && !ids.includes(l.to)));
    setChains((prev) =>
      prev.map((g) => g.filter((x) => !ids.includes(x))).filter((g) => g.length >= 2),
    );
    setSelected([]);""",
    """    touch(`rmmany:${ids.join(",")}`);
    setNotes((prev) => withoutIds(prev, ids));
    setLinks((prev) => prev.filter((l) => !ids.includes(l.from) && !ids.includes(l.to)));
    setChains((prev) => withoutIdsInGroups(prev, ids));
    setSelected([]);""",
)

s = s.replace(
    """    setNotes((prev) => prev.filter((n) => n.id !== id));
    setSelected((prev) => prev.filter((x) => x !== id));""",
    """    setNotes((prev) => withoutIds(prev, [id]));
    setSelected((prev) => withoutIds(prev.map((x) => ({ id: x })), [id]).map((o) => o.id));""",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- projFile：版本迁移 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\rb\projFile.ts"
t = io.open(p2, encoding="utf-8").read()
t = t.replace(
    "export function loadProjectFile(bytes: Uint8Array): LoadedProject {",
    """/** 把任意版本的工程 JSON 迁到当前结构（缺字段补默认值） */
export function migrateProject(data: unknown): ProjectFile {
  const raw = (data ?? {}) as Partial<ProjectFile> & { charts?: Record<string, unknown> };
  const charts = {} as Record<Difficulty, ChartData>;
  for (const d of DIFFS) {
    const c = (raw.charts ?? {})[d] as Partial<ChartData> | undefined;
    charts[d] = {
      notes: (c?.notes as MNote[] | undefined) ?? [],
      chains: c?.chains ?? [],
      bpmEvents: c?.bpmEvents?.length ? c.bpmEvents : [{ time: 0, bpm: 150 }],
      links: c?.links ?? [],
      version: c?.version ?? 14,
      flyTime: c?.flyTime ?? 2400,
    };
  }
  return {
    version: 1,
    meta: { info: raw.meta?.info ?? {} },
    charts,
    audioName: raw.audioName ?? null,
  };
}

export function loadProjectFile(bytes: Uint8Array): LoadedProject {""",
)
t = t.replace(
    "  const data = JSON.parse(strFromU8(json)) as ProjectFile;",
    "  const data = migrateProject(JSON.parse(strFromU8(json)));",
)
t = t.replace(
    'import type { ChartData, Difficulty, ProjectMeta } from "../project";',
    'import type { ChartData, Difficulty, ProjectMeta } from "../project";\nimport type { MNote } from "../mock";',
)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)
print("selection + migrate ok")
