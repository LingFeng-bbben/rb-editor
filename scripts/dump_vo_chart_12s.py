import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

p = r"E:\RBDX_2.1.0\rb-editor\public\samples\vo.rb"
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
    if flg & 8:
        o += 12
    hit = sp + tr
    if 11000 <= hit <= 13500:
        rows.append((i, hit, num, frm, refl, b4, t4, hex(flg)))

rows.sort(key=lambda r: r[1])
print(f"notes 11–13.5s: {len(rows)}")
for r in rows:
    i, hit, num, frm, refl, b4, t4, flg = r
    print(
        f"  idx={i:4d} hit={hit:6d} num={num} from={frm:5d} refl={refl} "
        f"color={b4[1]} top={b4[2]} type={b4[3]} long={t4[0]} pos={t4[1]} vo={t4[2]} flags={flg}"
    )
