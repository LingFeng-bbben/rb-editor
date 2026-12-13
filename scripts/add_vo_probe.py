import io

p = r"E:\RBDX_2.1.0\dec_test\param_test.py"
s = io.open(p, encoding="utf-8").read()

if "def song_v(" not in s:
    add = '''

def song_v():
    """VO flag matrix: 每 1.2 秒一颗，全部在 lane 3，看客户端贴图/入场。"""
    notes = []
    def add(t, **kw):
        notes.append(N(t, **kw))

    # R1: t=2s 起 7 颗，voFlag 0..6，flags=0x14
    for i in range(7):
        add(2000 + i * 1200, position=3, vo_flag=i, flags=0x14)

    # R2: t=12s 起 7 颗，voFlag 0..6，flags=0x04
    for i in range(7):
        add(12000 + i * 1200, position=3, vo_flag=i, flags=0x04)

    # R3: t=22s 起 6 颗，voFlag=2，flags 变化
    for i, f in enumerate((0x14, 0x04, 0x0C, 0x24, 0x34, 0x1C)):
        add(22000 + i * 1200, position=3, vo_flag=2, flags=f)

    return notes, 34000
'''
    s = s.replace("\nSONGS = {", add + "\nSONGS = {")
    s = s.replace(
        '    "p": (500999025, "PARAM P CHAIN REAL", song_p),',
        '    "p": (500999025, "PARAM P CHAIN REAL", song_p),\n    "v": (500999026, "PARAM V VO FLAG", song_v),',
    )
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("song_v added")
else:
    print("already present")
