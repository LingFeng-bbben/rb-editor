import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
import rbplus_lib as lib

path = r"E:\RBDX_2.1.0\songs\500100532_Everybody's Rich.rb"
raw = open(path, "rb").read()
z = zipfile.ZipFile(io.BytesIO(raw))
key = lib.KEYS["K2"]
pt = lib.decrypt_entry(z.read("note_har"), key)
if pt[:4] != b"RBFF":
    key = lib.KEYS["K1"]
    pt = lib.decrypt_entry(z.read("note_har"), key)

n = struct.unpack_from("<H", pt, 28)[0]
bc = struct.unpack_from("<H", pt, 30)[0]
off = 44
notes = {}
for i in range(n):
    st, fly, num, frm, rn = struct.unpack_from("<IiHHH", pt, off)
    pp = off + 14 + 2 * rn
    lt, pos, vo, res = struct.unpack_from("<4H", pt, pp + 4)
    typ = pt[pp + 3]
    flags = pt[pp + 12]
    notes[num] = (st, fly, st + fly, typ, pos)
    off = pp + 24 + (12 if flags & 8 else 0)

off += bc * 36
segs = {}
while off + 16 <= len(pt):
    num, seg = struct.unpack_from("<HH", pt, off)
    lane = pt[off + 4]
    t = struct.unpack_from("<i", pt, off + 8)[0]
    fly = struct.unpack_from("<H", pt, off + 12)[0]
    segs.setdefault(num, []).append((seg, lane, t, fly))
    off += 16

for num in list(segs)[:6]:
    st, fly, hit, typ, pos = notes.get(num, (0, 0, 0, 0, 0))
    ss = sorted(segs[num])
    print(f"note {num}: start={st} fly={fly} hit={hit} lane={pos} segs={len(ss)}")
    print("   ", [(s[0], s[1], s[2]) for s in ss])
