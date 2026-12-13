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

n = struct.unpack_from("<H", pt, 28)[0]
o = 44
rows = []
for i in range(n):
    off = o
    sp, tr, num, frm, pc = struct.unpack_from("<IiHHH", pt, o)
    o += 14
    refl = [struct.unpack_from("<H", pt, o + 2 * k)[0] for k in range(pc)]
    o += 2 * pc
    b4 = struct.unpack_from("<4b", pt, o)
    o += 4
    t4 = struct.unpack_from("<4h", pt, o)
    o += 8
    flg = struct.unpack_from("<I", pt, o)[0]
    o += 12
    chain = None
    if flg & 8:
        chain = struct.unpack_from("<HHH", pt, o)
        o += 12
    hit = sp + tr
    if 11000 <= hit <= 14000:
        rows.append((i, hit, sp, tr, num, frm, refl, b4, t4, hex(flg), chain))

rows.sort(key=lambda r: r[1])
print(f"notes 11–14s: {len(rows)}")
for r in rows:
    i, hit, sp, tr, num, frm, refl, b4, t4, flg, chain = r
    print(
        f"  idx={i:4d} hit={hit:6d} spawn={sp:6d} fly={tr:4d} num={num} from={frm} "
        f"refl={refl} same,col,top,type={b4} long,pos,vo,res={t4} flags={flg} chain={chain}"
    )
