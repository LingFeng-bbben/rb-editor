/* RBFF 谱面解析 */
export interface RbNote {
  index: number;
  startTime: number;
  flyTime: number;
  hitTime: number;
  number: number;
  fromNote: number;
  reflect: number[];
  sameTimeReflects: number;
  color: number; // 0 红 1 蓝
  isTop: number;
  type: number; // 0 note / 1 long / 2 slide
  longTime: number;
  position: number;
  voFlag: number;
  flags: number;
  chain?: { last: number; next: number; seg: number; time: number };
}

export interface RbBpm {
  time: number;
  bpm: number;
}

export interface RbSlide {
  number: number;
  seg: number;
  lane: number;
  time: number;
  fly: number;
}

export interface RbChart {
  version: number;
  bpm: number;
  endTime: number;
  notes: RbNote[];
  bpms: RbBpm[];
  slides: RbSlide[];
}

const dv = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

export function parseRbff(buf: Uint8Array): RbChart {
  const view = dv(buf);
  const magic = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
  if (magic !== "RBFF") throw new Error("不是 RBFF 谱面");

  const version = view.getUint32(4, true);
  const bpm = view.getFloat32(16, true);
  const endTime = view.getInt32(20, true);
  const noteCount = view.getUint16(28, true);
  const bpmCount = view.getUint16(30, true);
  const slideCount = view.getInt32(36, true);

  const notes: RbNote[] = [];
  let off = 44;

  for (let i = 0; i < noteCount; i++) {
    const startTime = view.getInt32(off, true);
    const flyTime = view.getUint32(off + 4, true);
    const number = view.getUint16(off + 8, true);
    const fromNote = view.getUint16(off + 10, true);
    const reflectNum = view.getUint16(off + 12, true);
    off += 14;
    const reflect: number[] = [];
    for (let r = 0; r < reflectNum; r++) {
      reflect.push(view.getUint16(off, true));
      off += 2;
    }
    const sameTimeReflects = buf[off];
    const color = buf[off + 1];
    const isTop = buf[off + 2];
    const type = buf[off + 3];
    off += 4;
    const longTime = view.getUint16(off, true);
    const position = view.getUint16(off + 2, true);
    const voFlag = view.getUint16(off + 4, true);
    off += 8; // longTime, position, voFlag, reserved
    const flags = buf[off];
    off += 4; // flags + 3 reserved
    off += 1; // version20 beat
    off += 7; // reserved

    let chain;
    if (flags & 0x08) {
      chain = {
        last: view.getUint16(off, true),
        next: view.getUint16(off + 2, true),
        seg: buf[off + 4],
        time: view.getUint16(off + 6, true),
      };
      off += 12;
    }

    notes.push({
      index: i,
      startTime,
      flyTime,
      hitTime: startTime + flyTime,
      number,
      fromNote,
      reflect,
      sameTimeReflects,
      color,
      isTop,
      type,
      longTime,
      position,
      voFlag,
      flags,
      chain,
    });
  }

  const bpms: RbBpm[] = [];
  for (let i = 0; i < bpmCount; i++) {
    const time = view.getInt32(off + 4, true);
    const value = view.getFloat32(off + 16, true);
    bpms.push({ time, bpm: value });
    off += 36;
  }

  const slides: RbSlide[] = [];
  for (let i = 0; i < slideCount; i++) {
    slides.push({
      number: view.getUint16(off, true),
      seg: view.getUint16(off + 2, true),
      lane: buf[off + 4],
      time: view.getInt32(off + 8, true),
      fly: view.getUint16(off + 12, true),
    });
    off += 16;
  }

  return { version, bpm, endTime, notes, bpms, slides };
}
