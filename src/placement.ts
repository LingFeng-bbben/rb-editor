/** 放置参数：下落时间（拍）/ 入场（voFlag）/ 随机轨道 */
export interface Placement {
  /**
   * 下落时间，单位是「拍」：实际毫秒 = beats × 60000 / BPM。
   * 1 拍 = 一个四分音符；默认 5 拍。
   */
  beats: number;
  /** 分音：步长 1/div 拍（1、2、3、4、6、8、12、16） */
  div: number;
  /** true = 普通入场（voFlag 2，圆贴图）；false = 直着下落（voFlag 0，心形贴图） */
  vo: boolean;
  /** 随机轨道（position = 0xFFFF） */
  random: boolean;
}

export const DEFAULT_BEATS = 5;
export const BEAT_DIVS = [1, 2, 3, 4, 6, 8, 12, 16];
export const MIN_BEATS = 0.125;
export const MAX_BEATS = 64;

/** 一拍的毫秒数（BPM 非法时按 150） */
export function msPerBeat(bpm: number): number {
  return 60000 / (bpm > 0 ? bpm : 150);
}

/** 拍数 → 下落时间（毫秒，至少 1ms） */
export function beatsToMs(beats: number, bpm: number): number {
  return Math.max(1, Math.round(beats * msPerBeat(bpm)));
}

/** 毫秒 → 拍数（用于把选中音符的 fly 显示成拍） */
export function msToBeats(ms: number, bpm: number): number {
  return ms / msPerBeat(bpm);
}

/** 按当前分音加减一拍的小步长，夹在 [MIN_BEATS, MAX_BEATS] */
export function stepBeats(beats: number, dir: number, div: number): number {
  const step = 1 / (div > 0 ? div : 1);
  const next = Math.round((beats + dir * step) * 1000) / 1000;
  return Math.max(MIN_BEATS, Math.min(MAX_BEATS, next));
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
