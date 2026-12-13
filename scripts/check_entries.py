import sys, zipfile, io, struct, os

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

files = {
    "ORIG": r"E:\RBDX_2.1.0\songs\500100532_Everybody's Rich.rb",
    "NEW": os.path.expanduser(r"~\Downloads\500100532_Everybody's Rich.rb"),
}

for label, path in files.items():
    z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
    print(f"== {label}")
    for info in z.infolist():
        raw = z.read(info.filename)
        n = len(raw)
        ok_size = n >= 8 and (n % 8) == 0
        a = struct.unpack_from(">I", raw, n - 8)[0] if n >= 8 else -1
        b = struct.unpack_from(">I", raw, n - 4)[0] if n >= 8 else -1
        trailer_ok = b == n - 8 and b == ((a + 7) & ~7)
        # 解密
        dec = None
        which = ""
        for name, key in (("K2", lib.KEYS["K2"]), ("K1", lib.KEYS["K1"])):
            try:
                dec = lib.decrypt_entry(raw, key)
                which = name
                break
            except Exception:
                continue
        magic = dec[:4] if dec else b""
        head = magic.decode("latin1") if magic else "?"
        print(
            f"  {info.filename:10s} size={n:8d} method={info.compress_type} sizeOK={ok_size} trailerOK={trailer_ok} "
            f"a={a} b={b} key={which or '-':2s} magic={head!r} flags=0x{info.flag_bits:04x}"
        )
