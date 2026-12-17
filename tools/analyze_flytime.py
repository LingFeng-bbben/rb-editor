#!/usr/bin/env python3
"""统计官方谱面音符「下落时间」（flyTime）对应多少拍 / 几分音符。

用法（相对本文件定位数据目录）：
    python tools/analyze_flytime.py [目录，默认 ../../decrypted]

每个音符：
    hit   = startTime + flyTime
    bpm   = hit 时刻生效的 BPM（最后的 time<=hit 的 BPM 事件，否则头部初始 BPM）
    beats = flyTime * bpm / 60000      （1 beat = 4 分音符 = 1 拍）
    value = beats / 4                  （以全音符为 1 的时值）

输出：
  1) beats 的分布（按 1/4 拍量化）
  2) 是否落在 1/4 拍（16 分音符）网格上
  3) 按「标准时值」归类（全音符 / 附点全 / 2分 / 4分 …，含若干拍数）
"""
from __future__ import annotations

import collections
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DIR = os.path.normpath(os.path.join(HERE, "..", "..", "decrypted"))


def parse_rbff(data: bytes):
    if data[:4] != b"RBFF":
        raise ValueError("not RBFF")
    version = struct.unpack_from("<I", data, 4)[0]
    bpm0 = struct.unpack_from("<f", data, 16)[0]
    n = struct.unpack_from("<H", data, 28)[0]
    bpm_count = struct.unpack_from("<H", data, 30)[0]
    o = 44
    notes = []
    for _ in range(n):
        start, fly, num, frm, refl = struct.unpack_from("<IiHHH", data, o)
        o += 14 + 2 * refl
        same, color, top, typ = struct.unpack_from("<4b", data, o)
        o += 4
        long_time, pos, vo, res = struct.unpack_from("<4h", data, o)
        o += 8
        flags = data[o]
        o += 12  # flags(1) + 11 保留（含 v20 beat）
        if flags & 0x08:
            o += 12
        notes.append((start, fly, typ, flags))
    events = []
    for _ in range(bpm_count):
        t, = struct.unpack_from("<i", data, o + 4)
        bpm, = struct.unpack_from("<f", data, o + 16)
        events.append((t, bpm))
        o += 36
    events.sort()
    return version, bpm0, notes, events


def bpm_at(events, bpm0, t):
    bpm = bpm0
    for et, eb in events:
        if et <= t:
            bpm = eb
        else:
            break
    return bpm


# 标准时值（拍数）→ 名称。1 拍 = 4 分音符 = 1/4 全音符。
NOTE_VALUES = [
    (0.25, "16分音符"),
    (0.5, "8分音符"),
    (0.75, "附点8分音符"),
    (1.0, "4分音符"),
    (1.5, "附点4分音符"),
    (2.0, "2分音符"),
    (2.5, "2分+8分"),
    (3.0, "附点2分音符"),
    (3.5, "附点2分+8分"),
    (4.0, "全音符"),
    (4.5, "全音符+8分"),
    (5.0, "全音符+4分"),
    (5.5, "全音符+附点4分"),
    (6.0, "附点全音符"),
    (6.5, "附点全+8分"),
    (7.0, "全音符+附点2分"),
    (7.5, "全音符+附点2分+8分"),
    (8.0, "倍全音符(2全)"),
    (9.0, "2全+4分"),
    (10.0, "2全+2分"),
    (12.0, "3全"),
]


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_DIR
    root = os.path.abspath(root)
    files = []
    for base, _dirs, names in os.walk(root):
        for nm in names:
            if nm.endswith(".rbff"):
                files.append(os.path.join(base, nm))
    print(f"数据集: {root}")
    print(f"rbff 文件数: {len(files)}")

    total = 0
    skip = 0
    beat12 = collections.Counter()      # beats * 4（1/4 拍量化）
    on_grid = 0
    err_small = 0
    val_hist = collections.Counter()    # 标准时值
    beats_list = []
    flies = []
    examples = {}

    for path in files:
        try:
            version, bpm0, notes, events = parse_rbff(open(path, "rb").read())
        except Exception:
            skip += 1
            continue
        for start, fly, typ, flags in notes:
            if fly <= 0 or fly > 60000:
                skip += 1
                continue
            hit = start + fly
            bpm = bpm_at(events, bpm0, hit)
            if bpm <= 0 or not math.isfinite(bpm):
                skip += 1
                continue
            beats = fly * bpm / 60000.0
            total += 1
            beats_list.append(beats)
            flies.append(fly)
            q = beats * 4
            beat12[round(q)] += 1
            if abs(q - round(q)) < 0.02:
                on_grid += 1
                err_small += 1
            # 标准时值（1% 容差）
            best = min(NOTE_VALUES, key=lambda nv: abs(beats - nv[0]) / nv[0])
            err = abs(beats - best[0]) / best[0]
            if err < 0.01:
                val_hist[best[1]] += 1
                if best[1] not in examples:
                    examples[best[1]] = (fly, round(bpm, 2), round(beats, 3), os.path.basename(os.path.dirname(path)))
            else:
                val_hist["(无标准对应)"] += 1

    print(f"\n总音符数: {total}  (跳过 {skip})")
    if total:
        bs = sorted(beats_list)
        def pct(p):
            return bs[int(len(bs) * p)]
        print(f"beats: 平均 {sum(bs)/len(bs):.2f}  中位 {pct(0.5):.2f}  "
              f"P10 {pct(0.10):.2f}  P90 {pct(0.90):.2f}  P99 {pct(0.99):.2f}")
        print(f"落在 1/4 拍（16 分音符）网格内: {on_grid}  {100.0*on_grid/total:.2f}%")

    print("\n== beats 分布（1/4 拍量化，前 15） ==")
    for q, c in beat12.most_common(15):
        print(f"  {q/4.0:6.2f} 拍  ({q:4d}/4)  {c:8d}  {100.0*c/total:6.2f}%")

    print("\n== 标准时值归类（容差 1%） ==")
    for name, c in val_hist.most_common():
        print(f"  {name:16s} {c:8d}  {100.0*c/total:6.2f}%")

    print("\n== 示例 ==")
    for name, (fly, bpm, beats, song) in examples.items():
        print(f"  {name:16s} fly={fly:5d}ms bpm={bpm:7.2f} beats={beats:6.3f}  例: {song}")

    # ---------- 原始 flyTime（毫秒）分布 ----------
    print("\n== flyTime 原始毫秒分布（与 BPM 无关） ==")
    if total:
        ms = sorted(flies)
        def pct_ms(p):
            return ms[int(len(ms) * p)]
        print(f"  样本 {len(ms)} 条；最小 {ms[0]}  最大 {ms[-1]}  不同取值 {len(set(ms))} 个")
        print(f"  平均 {sum(ms)/len(ms):.1f} ms  中位 {pct_ms(0.5)} ms  "
              f"P10 {pct_ms(0.10)}  P25 {pct_ms(0.25)}  P75 {pct_ms(0.75)}  P90 {pct_ms(0.90)}  P99 {pct_ms(0.99)}")
        buckets = collections.Counter()
        for v in ms:
            buckets[v // 250 * 250] += 1
        print("  250ms 分桶：")
        for lo in sorted(buckets):
            c = buckets[lo]
            bar = "#" * int(60.0 * c / max(buckets.values()))
            print(f"    {lo:5d}-{lo+249:5d} ms  {c:8d}  {100.0*c/len(ms):5.2f}%  {bar}")
        top = collections.Counter(ms).most_common(15)
        print("  最常见的具体值：")
        for v, c in top:
            print(f"    {v:5d} ms  {c:8d}  {100.0*c/len(ms):5.2f}%")


if __name__ == "__main__":
    main()
