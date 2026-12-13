import sys, zipfile, io, struct, os

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

for label, path in (
    ("V (new)", r"E:\RBDX_2.1.0\dec_test\out_v\500999026_PARAM V VO FLAG.rb"),
    ("P (old ok)", r"E:\RBDX_2.1.0\dec_test\out_p\500999025_PARAM P CHAIN REAL.rb"),
):
    if not os.path.exists(path):
        print(label, "missing", path)
        continue
    z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
    print(f"== {label}  size={os.path.getsize(path)}  entries={len(z.namelist())}")
    for info in z.infolist():
        raw = z.read(info.filename)
        n = len(raw)
        a = struct.unpack_from(">I", raw, n - 8)[0] if n >= 8 else -1
        b = struct.unpack_from(">I", raw, n - 4)[0] if n >= 8 else -1
        dec = None
        which = ""
        for name, key in (("K2", lib.KEYS["K2"]), ("K1", lib.KEYS["K1"])):
            try:
                dec = lib.decrypt_entry(raw, key)
                which = name
                break
            except Exception:
                continue
        magic = (dec[:4] if dec else b"").decode("latin1")
        print(
            f"   {info.filename:10s} size={n:8d} mod8={n % 8} a={a} b={b} "
            f"trailer={(b == n - 8 and b == ((a + 7) & ~7))} key={which or '-':2s} magic={magic!r}"
        )
