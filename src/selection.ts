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
