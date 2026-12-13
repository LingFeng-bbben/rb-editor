import type { ChartData } from "../project";
import { clamp } from "../util";

const MAGIC = new Uint8Array([0x52, 0x42, 0x46, 0x46]); // RBFF

const u8 = (v: number) => v & 0xff;
const MAX_NOTES = 0xffff;
const MAX_U16 = 0xffff;

class Writer {
  buf = new Uint8Array(1024);
  len = 0;

  private grow(n: number) {
    if (this.len + n <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.len + n) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }

  bytes(b: Uint8Array) {
    this.grow(b.length);
    this.buf.set(b, this.len);
    this.len += b.length;
  }
  u8(v: number) {
    this.grow(1);
    this.buf[this.len++] = u8(v);
  }
  u16(v: number) {
    this.grow(2);
    this.buf[this.len++] = u8(v);
    this.buf[this.len++] = u8(v >> 8);
  }
  u32(v: number) {
    this.grow(4);
    this.buf[this.len++] = u8(v);
    this.buf[this.len++] = u8(v >>> 8);
    this.buf[this.len++] = u8(v >>> 16);
    this.buf[this.len++] = u8(v >>> 24);
  }
  i32(v: number) {
    this.u32(v < 0 ? v + 0x100000000 : v);
  }
  f32(v: number) {
    const tmp = new DataView(new ArrayBuffer(4));
    tmp.setFloat32(0, v, true);
    this.bytes(new Uint8Array(tmp.buffer));
  }
  zeros(n: number) {
    this.grow(n);
    this.len += n;
  }

  done() {
    return this.buf.slice(0, this.len);
  }
}

/**
 * 把编辑器的 ChartData 编码成 RBFF 二进制。
 * 布局：44 字节头 → 音符记录 → BPM 事件（36 字节/条）→ slide 表（16 字节/条）
 *
 * 和客户端实测对齐的几条规则（见 docs/rb-notes.md）：
 * - chain 块：last/next 是链内前后音符的编号，seg 是链内序号，time = 下一颗的 hit - 本颗的 hit
 * - fromNote：本音符的反射源（reflectNote[] 的反向），没有就是 0xFFFF
 * - sameTimeReflects / flags 的 0x02、0x40、0x80 位：导入时保留，导出时原样回写
 */
export function encodeRbff(chart: ChartData, opts: { endTime: number }): Uint8Array {
  const notes = [...chart.notes].sort((a, b) => a.time - b.time);
  if (notes.length > MAX_NOTES) {
    throw new Error(`音符数量超过 ${MAX_NOTES}（当前 ${notes.length}），客户端格式放不下`);
  }
  const indexOf = new Map<string, number>();
  notes.forEach((n, i) => indexOf.set(n.id, i));

  const slides: { number: number; seg: number; lane: number; time: number; fly: number }[] = [];
  const flyOf = (n: { fly?: number }) => Math.max(1, Math.round(n.fly ?? chart.flyTime ?? 2400));

  // 链：给每颗音符算出 last / next / seg / time
  const chainLast = new Map<number, number>();
  const chainNext = new Map<number, number>();
  const chainSeg = new Map<number, number>();
  for (const group of chart.chains) {
    const nums = group
      .map((id) => indexOf.get(id))
      .filter((v): v is number => v !== undefined)
      .sort((a, b) => notes[a].time - notes[b].time);
    for (let i = 0; i < nums.length; i++) {
      chainLast.set(nums[i], i > 0 ? nums[i - 1] : 0xffff);
      chainNext.set(nums[i], i + 1 < nums.length ? nums[i + 1] : 0xffff);
      chainSeg.set(nums[i], i);
    }
  }

  // 反射：源和目标都按编号记录
  const reflectOf = new Map<number, number[]>();
  const fromOf = new Map<number, number>();
  for (const l of chart.links) {
    const from = indexOf.get(l.from);
    const to = indexOf.get(l.to);
    if (from === undefined || to === undefined) continue;
    const arr = reflectOf.get(from) ?? [];
    arr.push(to);
    reflectOf.set(from, arr);
    if (!fromOf.has(to)) fromOf.set(to, from);
  }

  const w = new Writer();
  const bpm0 = chart.bpmEvents[0]?.bpm || 150;
  const hasSlide = notes.some((n) => n.kind === "slide");
  const version = Math.max(chart.version || 13, hasSlide ? 14 : 13);

  // ── 头（44 字节）──
  w.bytes(MAGIC);
  w.u32(version);
  w.zeros(8);
  w.f32(bpm0);
  w.i32(Math.round(opts.endTime));
  w.i32(0); // seed
  const bpmCount = chart.bpmEvents.filter((b) => b.time > 0 && b.bpm > 0).length;
  // free_count = spawn < 1 的音符数（没有时直接放开的那些）
  let freeCount = 0;
  for (const n of notes) {
    if (Math.round(n.time) - flyOf(n) < 1) freeCount++;
  }
  w.u16(notes.length); // 28
  w.u16(bpmCount); // 30
  w.u16(freeCount); // 32
  w.zeros(2); // 34
  const slideCountAt = 36;
  w.u32(0); // 36 → 回填
  w.zeros(4); // 40

  // ── 音符记录 ──
  notes.forEach((n, i) => {
    const fly = flyOf(n);
    const hit = Math.round(n.time);
    const spawn = hit - fly;
    const reflect = reflectOf.get(i) ?? [];
    const isSlide = n.kind === "slide";
    const type = isSlide ? 2 : n.kind === "long" ? 1 : 0;
    // position 一律是轨道（官方 voFlag=2 的音符 position 也是 0–6）；随机音符写 0xFFFF
    const pos = isSlide ? n.lane : n.random ? 0xffff : n.lane;

    w.i32(spawn);
    w.u32(fly);
    w.u16(i);
    w.u16(fromOf.get(i) ?? 0xffff); // fromNote = 反射源
    w.u16(reflect.length);
    for (const r of reflect) w.u16(r);
    w.u8(n.raw?.sameTimeReflects ?? 0);
    w.u8(n.side === "red" ? 0 : 1);
    w.u8(n.top ? 1 : 0);
    w.u8(type);
    w.u16(n.kind === "long" ? clamp(Math.round(n.longTime ?? 0), 0, MAX_U16) : 0);
    w.u16(clamp(pos, 0, MAX_U16));
    w.u16(n.vo ? 2 : 0);
    w.u16(0);
    const last = chainLast.get(i);
    const next = chainNext.get(i);
    const inChain = last !== undefined || next !== undefined;
    // flags：0x04 常规 + 0x10，链加 0x08，反射源加 0x20，plain 加 0x01，剩下的位原样保留
    let flags = 0x14 | (n.raw?.extraFlags ?? 0);
    if (inChain) flags |= 0x08;
    if (reflect.length) flags |= 0x20;
    if (n.plain) flags |= 0x01;
    w.u32(flags);
    w.u8(0);
    w.u8(0);
    w.u16(0);
    w.u32(0);
    if (inChain) {
      const nextIdx = next !== undefined && next !== 0xffff ? next : undefined;
      const nextTime = nextIdx !== undefined ? Math.round(notes[nextIdx].time - hit) : 0;
      w.u16(last ?? 0xffff);
      w.u16(next ?? 0xffff);
      w.u8(chainSeg.get(i) ?? 0); // seg = 链内序号
      w.u8(0);
      w.u16(clamp(nextTime, 0, MAX_U16)); // time = 到下一颗的间隔
      w.zeros(4);
    }

    // slide 段表：跳过路径第一个点（那就是音符头本身）
    if (isSlide && n.slidePath && n.slidePath.length > 1) {
      for (let k = 1; k < n.slidePath.length; k++) {
        const p = n.slidePath[k];
        slides.push({
          number: i,
          seg: k - 1,
          lane: p.lane,
          // 段表时间相对 spawn
          time: Math.round(p.time - fly),
          fly,
        });
      }
    }
  });

  // ── BPM 事件 ──
  for (const ev of chart.bpmEvents) {
    if (ev.time <= 0 || !(ev.bpm > 0)) continue;
    w.zeros(4);
    w.i32(Math.round(ev.time));
    w.zeros(8);
    w.f32(ev.bpm);
    w.zeros(16);
  }

  // ── slide 表 ──
  for (const s of slides) {
    w.u16(s.number);
    w.u16(s.seg);
    w.u8(s.lane);
    w.zeros(3);
    w.i32(s.time);
    w.u16(s.fly);
    w.zeros(2);
  }

  const out = w.done();
  // 回填 slide 数量
  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
  dv.setUint16(slideCountAt, slides.length, true);
  return out;
}
