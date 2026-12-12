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
off = 44
for i in range(n):
    st, fly, num, frm, rn = struct.unpack_from("<IiHHH", pt, off)
    pp = off + 14 + 2 * rn
    typ = pt[pp + 3]
    flags = pt[pp + 12]
    if num in (158, 159, 160):
        lt, pos, vo, res = struct.unpack_from("<4H", pt, pp + 4)
        print(f"note num={num} start={st} fly={fly} hit={st+fly} type={typ} lane={pos} flags={hex(flags)}")
    off = pp + 24 + (12 if flags & 8 else 0)
