import sys, zipfile, io, struct

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

path = r"E:\RBDX_2.1.0\dec_test\out_v\500999026_PARAM V VO FLAG.rb"
z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
pt = lib.decrypt_entry(z.read("note_har"), lib.KEYS["K1"])
print("magic", pt[:4], "len", len(pt))
ver = struct.unpack_from("<I", pt, 4)[0]
bpm = struct.unpack_from("<f", pt, 16)[0]
end = struct.unpack_from("<i", pt, 20)[0]
n = struct.unpack_from("<H", pt, 28)[0]
bc = struct.unpack_from("<H", pt, 30)[0]
free = struct.unpack_from("<H", pt, 32)[0]
sc = struct.unpack_from("<i", pt, 36)[0]
print(f"ver={ver} bpm={bpm} end={end} notes={n} bpmCount={bc} free={free} slides={sc}")

o = 44
for i in range(n):
    sp, tr, num, frm, pc = struct.unpack_from("<IiHHH", pt, o)
    o += 14 + 2 * pc
    b4 = struct.unpack_from("<4b", pt, o)
    o += 4
    t4 = struct.unpack_from("<4h", pt, o)
    o += 8
    flg = struct.unpack_from("<I", pt, o)[0]
    o += 12
    if flg & 8:
        o += 12
    print(f"  #{i} spawn={sp} fly={tr} num={num} from={frm} refl={pc} color/top/type={b4[1:]} long/pos/vo={t4[:3]} flags=0x{flg:02x}")
print("walked to", o, "of", len(pt))
