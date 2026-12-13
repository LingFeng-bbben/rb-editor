import struct, sys

sys.stdout.reconfigure(encoding="utf-8")

paths = {
    "V (failed)": r"E:\RBDX_2.1.0\dec_test\out_v\500999026_PARAM V VO FLAG.rb",
    "P (ok)": r"E:\RBDX_2.1.0\dec_test\out_p\500999025_PARAM P CHAIN REAL.rb",
}

for label, path in paths.items():
    data = open(path, "rb").read()
    print(f"== {label} size={len(data)}")
    off = 0
    for i in range(4):
        if data[off:off + 4] != b"PK\x03\x04":
            print("   not local header", data[off:off + 4])
            break
        ver, flags, method, mt, md, crc, csize, usize, nlen, elen = struct.unpack_from("<HHHHHIIIHH", data, off + 4)
        name = data[off + 30:off + 30 + nlen].decode("latin1")
        print(f"   #{i} {name:10s} ver={ver} flags=0x{flags:04x} method={method} csize={csize} usize={usize} elen={elen}")
        off += 30 + nlen + elen + csize
    cd = data.rfind(b"PK\x01\x02")
    vmade, vneed, flags2 = struct.unpack_from("<HHH", data, cd + 4)
    print(f"   central: vmade={vmade} vneed={vneed} flags=0x{flags2:04x}")
