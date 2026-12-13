import glob, struct, collections, sys

sys.stdout.reconfigure(encoding="utf-8")
LEAD = struct.Struct("<iihhh")
cnt = collections.Counter()
flags_all = collections.Counter()
files = glob.glob(r"E:\RBDX_2.1.0\decrypted\*\note_*.rbff")
print("charts:", len(files))
for f in files:
    d = open(f, "rb").read()
    nc = struct.unpack_from("<h", d, 28)[0]
    o = 44
    for _ in range(nc):
        sp, tr, nid, start, pc = LEAD.unpack_from(d, o)
        o += LEAD.size
        if pc > 0:
            o += 2 * pc
        b4 = struct.unpack_from("<4b", d, o)
        o += 4
        t4 = struct.unpack_from("<4h", d, o)
        o += 8
        flg = struct.unpack_from("<I", d, o)[0]
        o += 4
        o += 8
        if flg & 8:
            o += 12
        vo = t4[2] == 2
        bit10 = bool(flg & 0x10)
        cnt[(vo, bit10)] += 1
        flags_all[(vo, flg & 0x3F)] += 1

print("(vo, bit0x10):", dict(cnt))
print("top flags for VO notes:", [(hex(f), n) for (vo, f), n in flags_all.most_common(200) if vo][:12])
print("top flags for non-VO:", [(hex(f), n) for (vo, f), n in flags_all.most_common(200) if not vo][:12])
