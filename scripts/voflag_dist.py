import glob, struct, collections, sys

sys.stdout.reconfigure(encoding="utf-8")
LEAD = struct.Struct("<iihhh")
cnt = collections.Counter()
for f in glob.glob(r"E:\RBDX_2.1.0\decrypted\*\note_*.rbff"):
    d = open(f, "rb").read()
    nc = struct.unpack_from("<h", d, 28)[0]
    o = 44
    for _ in range(nc):
        sp, tr, num, start, pc = LEAD.unpack_from(d, o)
        o += LEAD.size + 2 * pc
        b4 = struct.unpack_from("<4b", d, o)
        o += 4
        t4 = struct.unpack_from("<4h", d, o)
        o += 8
        flg = struct.unpack_from("<I", d, o)[0]
        o += 12
        if flg & 8:
            o += 12
        cnt[t4[2]] += 1
print("voFlag distribution:", dict(cnt.most_common(10)))
