import io

p = r"E:\RBDX_2.1.0\dec_test\param_test.py"
s = io.open(p, encoding="utf-8").read()

if "def song_vd(" not in s:
    add = '''

def song_vd():
    """VO 方向探针：固定 voFlag=2，只变 flags 的 0x10/0x20，每行同轨连续 5 颗。

    行 A: lane 3, flags 0x04（无 0x10/0x20）
    行 B: lane 3, flags 0x14（0x10）
    行 C: lane 3, flags 0x24（0x20）
    行 D: lane 3, flags 0x34（0x10|0x20）
    行 E: lane 0, flags 0x14（换轨道看是否影响方向）
    行 F: lane 6, flags 0x14
    行 G: lane 3, flags 0x06（0x02）x3
    行 H: lane 3, flags 0x05（0x01）x3
    行 I: lane 3, flags 0x04, voFlag=0（直落对照）x3
    行 J: lane 3, flags 0x14, voFlag=0 x3
    """
    notes = []
    t = [2000]

    def row(lane, flags, count=5, vo=2, gap=1200):
        for _ in range(count):
            notes.append(N(t[0], position=lane, vo_flag=vo, flags=flags))
            t[0] += gap
        t[0] += 1200  # 行间空档

    row(3, 0x04)
    row(3, 0x14)
    row(3, 0x24)
    row(3, 0x34)
    row(0, 0x14)
    row(6, 0x14)
    row(3, 0x06, count=3)
    row(3, 0x05, count=3)
    row(3, 0x04, count=3, vo=0)
    row(3, 0x14, count=3, vo=0)

    return notes, t[0] + 3000
'''
    s = s.replace("\nSONGS = {", add + "\nSONGS = {")
    s = s.replace(
        '    "v": (500999026, "PARAM V VO FLAG", song_v),',
        '    "v": (500999026, "PARAM V VO FLAG", song_v),\n    "vd": (500999027, "PARAM VD VO DIR", song_vd),',
    )
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("song_vd added")
else:
    print("already present")
