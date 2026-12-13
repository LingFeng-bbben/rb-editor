import struct, sys

sys.stdout.reconfigure(encoding="utf-8")

paths = {
    "ORIG": r"E:\RBDX_2.1.0\songs\500100532_Everybody's Rich.rb",
    "NEW": r"E:\RBDX_2.1.0\rb-editor\shots\dev\marisa.rb",
}

for label, path in paths.items():
    data = open(path, "rb").read()
    print(f"== {label} size={len(data)}")
    off = 0
    for i in range(3):
        sig = data[off:off + 4]
        if sig != b"PK\x03\x04":
            print(f"  offset {off}: not a local header: {sig!r}")
            break
        (ver, flags, method, mtime, mdate, crc, csize, usize, nlen, elen) = struct.unpack_from("<HHHHHIIIHH", data, off + 4)
        name = data[off + 30:off + 30 + nlen].decode("latin1")
        print(
            f"  local #{i}: name={name!r} ver={ver} flags=0x{flags:04x} method={method} "
            f"crc=0x{crc:08x} csize={csize} usize={usize} nlen={nlen} elen={elen}"
        )
        off += 30 + nlen + elen + csize + (0 if flags & 8 else 0)
        if flags & 8:
            print("    (data descriptor present)")
    # 中央目录开头
    cd = data.rfind(b"PK\x01\x02")
    if cd > 0:
        (vmade, vneed, flags, method, t, d, crc, csize, usize, nlen, elen, clen, disk, iattr, eattr, lho) = struct.unpack_from("<HHHHHHIIIHHHHHII", data, cd + 4)
        name = data[cd + 46:cd + 46 + nlen].decode("latin1")
        print(f"  central last: name={name!r} vmade={vmade} vneed={vneed} flags=0x{flags:04x} lho={lho}")
