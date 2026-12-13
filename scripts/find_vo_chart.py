import sys, os, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

root = r"E:\RBDX_2.1.0\songs"
best = []
for name in os.listdir(root):
    if not name.endswith(".rb"):
        continue
    try:
        z = zipfile.ZipFile(io.BytesIO(open(os.path.join(root, name), "rb").read()))
        pt = None
        for key in (lib.KEYS["K2"], lib.KEYS["K1"]):
            try:
                cand = lib.decrypt_entry(z.read("note_har"), key)
                if cand[:4] == b"RBFF":
                    pt = cand
                    break
            except Exception:
                continue
        if pt is None:
            continue
        n = struct.unpack_from("<H", pt, 28)[0]
        o = 44
        vo = 0
        for _ in range(n):
            sp, tr, num, start, pc = struct.unpack_from("<IiHHH", pt, o)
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
            if t4[2] == 2:
                vo += 1
        if vo:
            best.append((vo, name))
    except Exception:
        continue

best.sort(reverse=True)
print("charts with vo notes:", len(best))
for vo, name in best[:8]:
    print(f"  {vo:4d}  {name}")
