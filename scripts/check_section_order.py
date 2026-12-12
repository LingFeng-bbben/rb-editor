import sys, zipfile, io, struct, os

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
import rbplus_lib as lib

root = r"E:\RBDX_2.1.0\songs"
found = 0
for name in os.listdir(root):
    if not name.endswith(".rb"):
        continue
    path = os.path.join(root, name)
    try:
        z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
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
        bc = struct.unpack_from("<H", pt, 30)[0]
        sc = struct.unpack_from("<i", pt, 36)[0]
        if bc > 0 and sc > 0:
            n = struct.unpack_from("<H", pt, 28)[0]
            off = 44
            for i in range(n):
                st, fly, num, frm, rn = struct.unpack_from("<IiHHH", pt, off)
                pp = off + 14 + 2 * rn
                flags = pt[pp + 12]
                off = pp + 24 + (12 if flags & 8 else 0)
            # 假设 A：bpm 先，slide 后
            offA = off + bc * 36
            lanesA = [pt[offA + i * 16 + 4] for i in range(min(sc, 50))]
            badA = sum(1 for l in lanesA if l > 6)
            # 假设 B：slide 先，bpm 后
            offB = off
            lanesB = [pt[offB + i * 16 + 4] for i in range(min(sc, 50))]
            badB = sum(1 for l in lanesB if l > 6)
            print(f"{name}: notes={n} bpm={bc} slide={sc}  bpm-first bad lanes={badA}/{len(lanesA)}  slide-first bad lanes={badB}/{len(lanesB)}")
            found += 1
            if found >= 6:
                break
    except Exception:
        continue
print("checked", found)
