import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
import rbplus_lib as lib

path = r"E:\RBDX_2.1.0\dec_test\out_e\500999014_PARAM E SLIDE.rb"
raw = open(path, "rb").read()
z = zipfile.ZipFile(io.BytesIO(raw))
key = lib.KEYS["K1"]
try:
    pt = lib.decrypt_entry(z.read("note_har"), key)
except Exception:
    key = lib.KEYS["K2"]
    pt = lib.decrypt_entry(z.read("note_har"), key)

n = struct.unpack_from("<H", pt, 28)[0]
bc = struct.unpack_from("<H", pt, 30)[0]
sc = struct.unpack_from("<i", pt, 36)[0]
print("notes", n, "bpmEvents", bc, "slides", sc)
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
for i in range(sc):
    num, seg = struct.unpack_from("<HH", pt, off)
    lane = pt[off + 4]
    t = struct.unpack_from("<i", pt, off + 8)[0]
    fly = struct.unpack_from("<H", pt, off + 12)[0]
    print(f"slide note={num} seg={seg} lane={lane} time={t} fly={fly}  noteInfo={notes.get(num)}")
    off += 16
