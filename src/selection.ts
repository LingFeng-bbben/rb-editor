/** 选中态逻辑（纯函数，便于测试） */
export function toggleSelection(current: string[], id: string, additive: boolean): string[] {
  if (!additive) {
    return current.length === 1 && current[0] === id ? current : [id];
  }
  return current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
}

export function withoutIds<T extends { id: string }>(items: T[], ids: string[]): T[] {
  if (!ids.length) return items;
  return items.filter((it) => !ids.includes(it.id));
}

export function withoutIdsInGroups(groups: string[][], ids: string[], minLen = 2): string[][] {
  if (!ids.length) return groups;
  return groups.map((g) => g.filter((x) => !ids.includes(x))).filter((g) => g.length >= minLen);
}

/**
 * 新增一条 chain：已经在别的链里的音符先摘出来，再整组加入。
 * 少于两颗音符的组直接丢弃。
 */
export function addChain(groups: string[][], group: string[], minLen = 2): string[][] {
  const ids = new Set(group);
  const next = groups
    .map((g) => g.filter((id) => !ids.has(id)))
    .filter((g) => g.length >= minLen);
  if (group.length >= minLen) next.push([...group]);
  return next;
}

/** 同一颗音符出现在多条 chain 里时，返回重复的 id（导出前校验用） */
export function duplicateChainNotes(groups: string[][]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const g of groups) {
    for (const id of g) {
      if (seen.has(id)) dup.add(id);
      else seen.add(id);
    }
  }
  return [...dup];
}
