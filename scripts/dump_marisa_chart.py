import sys, zipfile, io, struct, collections

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

p = r"E:\RBDX_2.1.0\songs\500100066_魔理沙は大変なものを盗んでいきました.rb"
z = zipfile.ZipFile(io.BytesIO(open(p, "rb").read()))
pt = None
for key in (lib.KEYS["K2"], lib.KEYS["K1"]):
    try:
        c = lib.decrypt_entry(z.read("note_har"), key)
        if c[:4] == b"RBFF":
            pt = c
            break
    except Exception:
        pass

n = struct.unpack_from("<H", pt, 28)[0]
o = 44
flags = collections.Counter()
types = collections.Counter()
tops = collections.Counter()
vos = collections.Counter()
positions = collections.Counter()
fromnotes = collections.Counter()
longs = collections.Counter()
samples = []
for i in range(n):
    sp, tr, num, frm, pc = struct.unpack_from("<IiHHH", pt, o)
    o += 14
    if pc:
        o += 2 * pc
    b4 = struct.unpack_from("<4b", pt, o)
    o += 4
    t4 = struct.unpack_from("<4h", pt, o)
    o += 8
    flg = struct.unpack_from("<I", pt, o)[0]
    o += 12
    if flg & 8:
        o += 12
    flags[flg & 0x3F] += 1
    types[b4[3]] += 1
    tops[b4[2]] += 1
    vos[t4[2]] += 1
    positions[t4[1]] += 1
    fromnotes["has" if 0 <= frm <= n else "none"] += 1
    longs[t4[0]] += 1
    if i < 12:
        samples.append((num, sp, tr, frm, pc, b4, t4, hex(flg)))

print("flags:", [(hex(k), v) for k, v in flags.most_common(12)])
print("types:", dict(types))
print("isTop:", dict(tops))
print("voFlag:", dict(vos))
print("positions:", dict(positions))
print("fromNote:", dict(fromnotes))
print("\nfirst notes:")
for s in samples:
    print(" ", s)
