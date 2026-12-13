import sys, zipfile, io, struct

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

ver = struct.unpack_from("<I", pt, 4)[0]
bpm = struct.unpack_from("<f", pt, 16)[0]
n = struct.unpack_from("<H", pt, 28)[0]
bc = struct.unpack_from("<H", pt, 30)[0]
sc = struct.unpack_from("<i", pt, 36)[0]
print(f"version={ver} bpm={bpm} notes={n} bpmEvents={bc} slides={sc} bytes={len(pt)}")

# 1:33 = 93s，第 67 小节（170BPM 时 1 小节 ≈ 1412ms）
o = 44
rows = []
for i in range(n):
    off = o
    sp, tr, num, frm, pc = struct.unpack_from("<IiHHH", pt, o)
    o += 14
    refl = []
    for k in range(pc):
        refl.append(struct.unpack_from("<H", pt, o + 2 * k)[0])
    o += 2 * pc
    b4 = struct.unpack_from("<4b", pt, o)
    o += 4
    t4 = struct.unpack_from("<4h", pt, o)
    o += 8
    flg = struct.unpack_from("<I", pt, o)[0]
    o += 12
    chain = None
    if flg & 8:
        chain = struct.unpack_from("<HHI", pt, o)[0:3]
        o += 12
    hit = sp + tr
    if 89000 <= hit <= 96000:
        rows.append((i, hit, num, frm, pc, b4, t4, hex(flg), pt[off:off + 24].hex()))

print(f"notes in 89–96s: {len(rows)}")
seen = {}
for r in rows:
    key = (r[5], r[6], r[7])
    seen[key] = seen.get(key, 0) + 1
for k, v in seen.items():
    print("  fields", k, "x", v)
print("samples:")
for r in rows[:10]:
    print("  idx=%d hit=%d num=%d frm=%d pc=%d b4=%s t4=%s flags=%s raw=%s" % r)
