import sys, zipfile, io, struct, os

sys.path.insert(0, r"E:\RBDX_2.1.0\dec_test")
sys.stdout.reconfigure(encoding="utf-8")
import rbplus_lib as lib

orig_path = r"E:\RBDX_2.1.0\songs\500100532_Everybody's Rich.rb"
new_path = os.path.expanduser(r"~\Downloads\500100532_Everybody's Rich.rb")


def load(path):
    z = zipfile.ZipFile(io.BytesIO(open(path, "rb").read()))
    return z


def decrypt(z, name):
    raw = z.read(name)
    for key in (lib.KEYS["K2"], lib.KEYS["K1"]):
        try:
            pt = lib.decrypt_entry(raw, key)
            return pt, key
        except Exception:
            continue
    raise RuntimeError(f"cannot decrypt {name}")


for label, path in (("ORIG", orig_path), ("NEW", new_path)):
    z = load(path)
    names = sorted(z.namelist())
    print(f"== {label}: {len(names)} entries: {names}")
    info, _ = decrypt(z, "info")
    txt = info.decode("utf-8", "replace")
    for key in ("ID", "Version", "BpmMin", "BpmMax", "Basic", "Medium", "Hard"):
        i = txt.find(f"<key>{key}</key>")
        if i >= 0:
            frag = txt[i:i + 60].replace("\n", " ").replace("\t", "")
            print("   ", frag[:60])
    for d in ("note_bas", "note_med", "note_har"):
        if d not in names:
            print(f"    {d}: MISSING")
            continue
        pt, key = decrypt(z, d)
        if pt[:4] != b"RBFF":
            print(f"    {d}: bad magic {pt[:4]}")
            continue
        ver = struct.unpack_from("<I", pt, 4)[0]
        bpm = struct.unpack_from("<f", pt, 16)[0]
        end = struct.unpack_from("<i", pt, 20)[0]
        seed = struct.unpack_from("<i", pt, 24)[0]
        n = struct.unpack_from("<H", pt, 28)[0]
        bc = struct.unpack_from("<H", pt, 30)[0]
        free = struct.unpack_from("<H", pt, 32)[0]
        sc = struct.unpack_from("<i", pt, 36)[0]
        extra = struct.unpack_from("<4s", pt, 40)[0]
        print(f"    {d}: key={key is lib.KEYS['K1'] and 'K1' or 'K2'} ver={ver} notes={n} bpm={bpm} end={end} seed={seed} bpmCount={bc} free={free} slide={sc} tail40={extra.hex()} bytes={len(pt)}")
