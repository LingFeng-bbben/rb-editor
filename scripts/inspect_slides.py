import sys, zipfile, io, struct, collections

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

ver = struct.unpack_from("<I", pt, 4)[0]
n = struct.unpack_from("<H", pt, 28)[0]
bc = struct.unpack_from("<H", pt, 30)[0]
slide = struct.unpack_from("<i", pt, 36)[0]
print("version", ver, "notes", n, "bpmEvents", bc, "slide", slide)

off = 44
types = collections.Counter()
for i in range(n):
    st, fly, num, frm, rn = struct.unpack_from("<IiHHH", pt, off)
    pp = off + 14 + 2 * rn
    typ = pt[pp + 3]
    flags = pt[pp + 12]
    types[typ] += 1
    off = pp + 24 + (12 if flags & 8 else 0)
print("note types", dict(types))

off += bc * 36
left = len(pt) - off
print("slide table bytes left", left, "→ records", left // 16)
for i in range(min(14, left // 16)):
    num, seg = struct.unpack_from("<HH", pt, off)
    lane = pt[off + 4]
    t = struct.unpack_from("<i", pt, off + 8)[0]
    fly = struct.unpack_from("<H", pt, off + 12)[0]
    print(f"  slide #{i} note={num} seg={seg} lane={lane} time={t} fly={fly}")
    off += 16
