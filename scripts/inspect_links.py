import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
import rbplus_lib as lib

path = r"E:\RBDX_2.1.0\rb-editor\public\samples\slide.rb"
raw = open(path, "rb").read()
z = zipfile.ZipFile(io.BytesIO(raw))
pt = lib.decrypt_entry(z.read("note_har"), lib.KEYS["K2"])
if pt[:4] != b"RBFF":
    pt = lib.decrypt_entry(z.read("note_har"), lib.KEYS["K1"])

n = struct.unpack_from("<H", pt, 28)[0]
off = 44
edges = []
reflect_counts = {}
for i in range(n):
    st, fly, num, frm, rn = struct.unpack_from("<IiHHH", pt, off)
    pp = off + 14
    refl = [struct.unpack_from("<H", pt, off + 14 + 2 * k)[0] for k in range(rn)]
    flags = pt[pp + 2 * rn + 12]
    if refl:
        reflect_counts[num] = len(refl)
        for r in refl:
            edges.append((num, r))
    off = pp + 2 * rn + 24 + (12 if flags & 8 else 0)

print("notes", n, "edges", len(edges))
print("distinct from", len(set(a for a, b in edges)), "distinct to", len(set(b for a, b in edges)))
print("sample edges", edges[:8])
print("max reflect count", max(reflect_counts.values()) if reflect_counts else 0)
from collections import Counter

print("from counter top", Counter(a for a, b in edges).most_common(5))
print("to counter top", Counter(b for a, b in edges).most_common(5))
