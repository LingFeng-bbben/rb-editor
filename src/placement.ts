/** 放置参数：飞行时间 / 入场（voFlag）/ 随机轨道 */
export interface Placement {
  /** 飞行时间 ms */
  fly: number;
  /** true = 普通入场（voFlag 2，圆贴图）；false = 直着下落（voFlag 0，心形贴图） */
  vo: boolean;
  /** 随机轨道（position = 0xFFFF） */
  random: boolean;
}

/**
 * 直着下落（voFlag = 0）的音符必须是固定轨道：客户端只在普通入场（voFlag = 2）上做随机。
 * 因此 random 为真时强制 voFlag = 2。
 */
export function normalizePlacement(p: Placement): Placement {
  if (!p.random || p.vo) return p;
  return { ...p, vo: true };
}

/** 把工具栏的一次改动应用到放置参数（保持 voFlag 0 与随机互斥） */
export function patchPlacement(p: Placement, patch: Partial<Placement>): Placement {
  const next: Placement = { ...p, ...patch };
  // 用户明确勾上「直着下落」时，随机必须一起关掉
  if (patch.vo === false) next.random = false;
  // 用户勾上「随机」时，入场自动切成普通入场（voFlag 2）
  if (next.random) next.vo = true;
  return next;
}

/**
 * 对已选音符应用同一条规则（返回新对象；没有相关字段时原样返回）。
 * 注意：只对用户在工具栏上改的字段生效，不会改写导入数据里没动过的组合。
 */
export function applyPlacementToNote<T extends { vo?: boolean; random?: boolean }>(
  note: T,
  patch: Partial<Placement>,
): T {
  if (patch.vo === undefined && patch.random === undefined) return note;
  const next = { ...note };
  if (patch.vo !== undefined) next.vo = patch.vo;
  if (patch.random !== undefined) next.random = patch.random;
  if (patch.vo === false) next.random = false;
  if (next.random) next.vo = true;
  return next as T;
}
