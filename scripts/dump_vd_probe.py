import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

p = r"E:\RBDX_2.1.0\probes\500999027_PARAM VD VO DIR.rb"
z = zipfile.ZipFile(io.BytesIO(open(p, "rb").read()))
pt = lib.decrypt_entry(z.read("note_har"), lib.KEYS["K1"])
n = struct.unpack_from("<H", pt, 28)[0]
o = 44
rows = []
for i in range(n):
    sp, tr, num, frm, pc = struct.unpack_from("<IiHHH", pt, o)
    o += 14 + 2 * pc
    b4 = struct.unpack_from("<4b", pt, o)
    o += 4
    t4 = struct.unpack_from("<4h", pt, o)
    o += 8
    flg = struct.unpack_from("<I", pt, o)[0]
    o += 12
    if flg & 8:
        o += 12
    hit = struct.unpack("<i", struct.pack("<I", sp & 0xFFFFFFFF))[0] + tr
    rows.append((hit, t4[1], t4[2], flg & 0x3F))

rows.sort()
print("hit_ms  sec   lane  vo  flags")
for hit, lane, vo, flg in rows:
    print(f"{hit:6d}  {hit/1000:5.2f}   {lane}    {vo}   0x{flg:02x}")
print("total", len(rows), "end", rows[-1][0])
