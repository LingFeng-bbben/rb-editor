import type { MNote } from "./project";
import { hitEvents } from "./notes";

export type SoundSide = MNote["side"];
export type SoundKind = "own" | "supplement";

export interface SoundEvent {
  time: number;
  kind: SoundKind;
  side: SoundSide;
}

/** 1P / 2P 打击音开关：最多只有一侧开启 */
export type SideSound = Record<SoundSide, boolean>;

/** 点一侧的静音按钮：开启另一侧时自动关掉原来那侧，再点一次是全部关闭 */
export function toggleSideSound(state: SideSound, side: SoundSide): SideSound {
  if (state[side]) return { red: false, blue: false };
  return { red: side === "red", blue: side === "blue" };
}

/**
 * 判定线打击音事件（已按时间合并）：
 * - 开启侧在该时间有 note ⇒ own（开启侧的谱面音）
 * - 只有另一侧有 note ⇒ supplement（补音）
 * - 同时间多颗 / 双押 / 多押只产生一个事件，避免叠音变响
 */
export function hitSoundEvents(notes: MNote[], enabled: SoundSide | null): SoundEvent[] {
  if (!enabled) return [];
  const byTime = new Map<number, Set<SoundSide>>();
  for (const ev of hitEvents(notes)) {
    const t = Math.round(ev.time);
    let sides = byTime.get(t);
    if (!sides) {
      sides = new Set<SoundSide>();
      byTime.set(t, sides);
    }
    sides.add(ev.side);
  }
  const out: SoundEvent[] = [];
  for (const [time, sides] of byTime) {
    if (sides.has(enabled)) {
      out.push({ time, kind: "own", side: enabled });
    } else {
      out.push({ time, kind: "supplement", side: enabled === "red" ? "blue" : "red" });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}
