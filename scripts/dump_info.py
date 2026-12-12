import sys, zipfile, io

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
import rbplus_lib as lib

path = r"E:\RBDX_2.1.0\rb-editor\public\samples\slide.rb"
z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
print(sorted(z.namelist()))
raw = z.read("info")
for key in (lib.KEYS["K2"], lib.KEYS["K1"]):
    try:
        pt = lib.decrypt_entry(raw, key)
        print(pt.decode("utf-8", "replace")[:2000])
        break
    except Exception as e:
        print("fail", e)
