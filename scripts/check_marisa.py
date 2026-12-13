import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

path = r"E:\RBDX_2.1.0\rb-editor\shots\dev\marisa.rb"
z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
print("entries:", z.namelist())
for info in z.infolist():
    raw = z.read(info.filename)
    n = len(raw)
    ok = n >= 8 and (n % 8) == 0
    a = struct.unpack_from(">I", raw, n - 8)[0]
    b = struct.unpack_from(">I", raw, n - 4)[0]
    dec = None
    which = ""
    for name, key in (("K2", lib.KEYS["K2"]), ("K1", lib.KEYS["K1"])):
        try:
            dec = lib.decrypt_entry(raw, key)
            which = name
            break
        except Exception:
            continue
    magic = (dec[:8] if dec else b"")[:8]
    print(
        f"  {info.filename:10s} size={n:8d} flags=0x{info.flag_bits:04x} sizeOK={ok} "
        f"a={a} b={b} trailer={(b == n - 8 and b == ((a + 7) & ~7))} key={which or '-':2s} magic={magic!r}"
    )

# info 内容
for name, key in (("K2", lib.KEYS["K2"]), ("K1", lib.KEYS["K1"])):
    try:
        info = lib.decrypt_entry(z.read("info"), key)
        print(f"\ninfo with {name}:\n{info.decode('utf-8', 'replace')}")
        break
    except Exception as e:
        print(f"info {name} failed: {e}")
