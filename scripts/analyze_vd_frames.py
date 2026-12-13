import glob
import numpy as np
from PIL import Image

files = sorted(glob.glob(r"E:\RBDX_2.1.0\rb-editor\shots\dev\vd\f*.png"))
print("frames", len(files))

def pink_blobs(path):
    im = Image.open(path).convert("RGB")
    a = np.array(im).astype(int)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    # 音符：高饱和粉/红
    mask = (r > 150) & (r - g > 60) & (r - b > 20)
    h, w = mask.shape
    cols = mask.sum(axis=0)
    # 找列峰
    peaks = []
    x = 0
    while x < w:
        if cols[x] > 4:
            s = x
            while x < w and cols[x] > 4:
                x += 1
            peaks.append(((s + x - 1) // 2, int(cols[s:x].max())))
        else:
            x += 1
    return w, h, peaks

# 打印前 30 秒、每 0.5 秒的列峰
for i, f in enumerate(files[:60]):
    w, h, peaks = pink_blobs(f)
    if peaks:
        print(f"{i/2:5.1f}s  peaks(x,count)={peaks[:6]}")
