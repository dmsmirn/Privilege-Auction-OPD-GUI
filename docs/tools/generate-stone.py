"""Генератор фоновой текстуры public/bg-stone.webp (тёмный потрескавшийся камень
с неяркими алмазами). Рисуется с нуля, без чужих изображений.

Запуск: python3 docs/tools/generate-stone.py public/bg-stone.webp
Нужны: numpy, Pillow.
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import math, sys

rng = np.random.default_rng(7)
W, H = 1920, 1200

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def vnoise(w, h, cell, seed):
    r = np.random.default_rng(seed)
    gw, gh = w // cell + 3, h // cell + 3
    g = r.random((gh, gw)).astype(np.float32)
    im = Image.fromarray((g * 255).astype(np.uint8)).resize((gw * cell, gh * cell), Image.BICUBIC)
    a = np.asarray(im, dtype=np.float32) / 255
    ox, oy = r.integers(0, cell, 2)
    return a[oy:oy + h, ox:ox + w]

def fbm(w, h, base, octs, seed):
    tot = np.zeros((h, w), np.float32); amp = 1; norm = 0
    for i in range(octs):
        c = max(2, base // (2 ** i))
        tot += amp * vnoise(w, h, c, seed + i); norm += amp; amp *= 0.5
    return tot / norm

Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
# искажение координат: трещины получаются неровными
wx = (fbm(W, H, 160, 4, 11) - 0.5) * 90 + (fbm(W, H, 14, 2, 21) - 0.5) * 14
wy = (fbm(W, H, 160, 4, 31) - 0.5) * 90 + (fbm(W, H, 14, 2, 41) - 0.5) * 14
Xw, Yw = X + wx, Y + wy

# зёрна Вороного: плиты разного размера + мелкая крошка
seeds = []
step = 210
for gy in range(-1, H // step + 2):
    for gx in range(-1, W // step + 2):
        seeds.append((gx * step + rng.uniform(-0.5, 0.5) * step * 1.1,
                      gy * step + rng.uniform(-0.5, 0.5) * step * 1.1))
for _ in range(120):  # скопления мелких обломков
    cx, cy = rng.uniform(0, W), rng.uniform(0, H)
    for _ in range(rng.integers(2, 6)):
        seeds.append((cx + rng.normal(0, 38), cy + rng.normal(0, 38)))
S = np.array(seeds, np.float32)
N = len(S)
cell_tone = rng.uniform(26, 46, N).astype(np.float32)
cell_g = rng.normal(0, 0.05, (N, 2)).astype(np.float32)
cell_lit = rng.random(N) < 0.5

d1 = np.zeros((H, W), np.float32); d2 = np.zeros((H, W), np.float32)
idx = np.zeros((H, W), np.int32)
rows = 40
for y0 in range(0, H, rows):
    y1 = min(H, y0 + rows)
    px = Xw[y0:y1].reshape(-1, 1); py = Yw[y0:y1].reshape(-1, 1)
    d = (px - S[:, 0]) ** 2 + (py - S[:, 1]) ** 2
    part = np.argpartition(d, 1, axis=1)[:, :2]
    a = np.take_along_axis(d, part, 1)
    order = np.argsort(a, axis=1)
    part = np.take_along_axis(part, order, 1); a = np.take_along_axis(a, order, 1)
    shp = (y1 - y0, W)
    idx[y0:y1] = part[:, 0].reshape(shp)
    d1[y0:y1] = np.sqrt(a[:, 0]).reshape(shp); d2[y0:y1] = np.sqrt(a[:, 1]).reshape(shp)
e = d2 - d1

# тон плиты с наклоном (свет скользит по граням)
sx = S[idx, 0]; sy = S[idx, 1]
tone = cell_tone[idx] + cell_g[idx, 0] * (Xw - sx) * 3 + cell_g[idx, 1] * (Yw - sy) * 3
# лёгкая штриховка вдоль скола
streak = fbm(W, H, 5, 2, 51)
tone += (fbm(W, H, 90, 3, 61) - 0.5) * 16 + (streak - 0.5) * 6
# фаска у трещин: подсвеченный край и тёмная щель
crack = smooth(0.0, 4.5, e)
edge_hi = np.exp(-((e - 7) / 3.5) ** 2) * np.where(cell_lit[idx], 14, 3)
tone = (tone + edge_hi) * (0.04 + 0.96 * crack)
# крошка и пыль возле трещин
near = 1 - smooth(5, 34, e)
grain = rng.normal(0, 1, (H, W)).astype(np.float32)
clump = fbm(W, H, 9, 3, 71) - 0.5
tone += near * (grain * 9 + clump * 40)
pits = (fbm(W, H, 6, 2, 81) > 0.66) & (near > 0.2)
tone[pits] *= 0.35
tone += grain * 2.2  # общее зерно

# виньетка и общее затемнение
vx = (X / W - 0.5) * 2; vy = (Y / H - 0.5) * 2
vig = 1 - 0.38 * np.clip(vx ** 2 * 0.8 + vy ** 2 * 0.9, 0, 1.3)
tone = np.clip(tone * vig * 0.78, 1, 255)

base = np.stack([tone * 1.0, tone * 0.99, tone * 1.03], -1)  # нейтральный, чуть прохладный
img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')

# ---------- бриллианты ----------
def gem(size, seed):
    r = np.random.default_rng(seed)
    ss = 4; R = size * ss; c = R
    im = Image.new('RGBA', (2 * R, 2 * R), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
    n = 8
    rot = r.uniform(0, math.pi / 4)
    squash = r.uniform(0.82, 1.0)
    def pt(rad, ang):
        return (c + math.cos(ang) * rad * R * 0.96, c + math.sin(ang) * rad * R * 0.96 * squash)
    light = r.uniform(0, 2 * math.pi)
    tint = np.array([196, 214, 236]) if r.random() < 0.7 else np.array([214, 206, 232])
    def col(ang, v):
        lv = 0.5 + 0.5 * math.cos(ang - light)
        k = (0.22 + 0.55 * lv * v + r.uniform(-0.06, 0.06)) * 0.5
        return tuple(int(np.clip(tint[i] * k, 0, 255)) for i in range(3)) + (255,)
    outer = [pt(1.0, rot + i * 2 * math.pi / n) for i in range(n)]
    mid = [pt(0.68, rot + (i + 0.5) * 2 * math.pi / n) for i in range(n)]
    inner = [pt(0.42, rot + i * 2 * math.pi / n) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        a0 = rot + (i + 0.5) * 2 * math.pi / n
        dr.polygon([outer[i], outer[j], mid[i]], fill=col(a0, 0.9))
        dr.polygon([outer[i], mid[i], inner[i]], fill=col(a0 - 0.4, 1.0))
        dr.polygon([outer[j], mid[i], inner[j]], fill=col(a0 + 0.4, 0.8))
        dr.polygon([inner[i], inner[j], mid[i]], fill=col(a0, 1.15))
    dr.polygon(inner, fill=col(light, 1.5))
    # контур огранки
    dr.line(outer + [outer[0]], fill=(20, 22, 26, 255), width=ss)
    return im.resize((2 * size, 2 * size), Image.LANCZOS)

# места: рядом с трещинами, чтобы выглядело органично
cand = np.argwhere((e < 9) & (e > 3))
r = np.random.default_rng(99)
placed = []
count = 15
tries = 0
while len(placed) < count and tries < 4000:
    tries += 1
    y, x = cand[r.integers(len(cand))]
    if not (60 < x < W - 60 and 60 < y < H - 60):
        continue
    if any((x - px) ** 2 + (y - py) ** 2 < 260 ** 2 for px, py in placed):
        continue
    placed.append((x, y))
big = {0: 3, 1: 3}
for k, (x, y) in enumerate(placed):
    size = int(r.choice([16, 20, 26, 32, 40, 50], p=[.2, .24, .22, .16, .12, .06]))
    g = gem(size, 500 + k)
    ang = r.uniform(-25, 25)
    g = g.rotate(ang, resample=Image.BICUBIC, expand=True)
    gw, gh = g.size
    ga = np.asarray(g).astype(np.float32)
    # частично засыпаны крошкой: шумовая маска, сильнее с одной стороны
    nz = fbm(gw, gh, max(3, gw // 6), 3, 700 + k)
    yy, xx = np.mgrid[0:gh, 0:gw].astype(np.float32)
    dirx, diry = math.cos(r.uniform(0, 6.28)), math.sin(r.uniform(0, 6.28))
    side = ((xx - gw / 2) * dirx + (yy - gh / 2) * diry) / (max(gw, gh) / 2)
    bury = np.clip(smooth(0.0, 1.0, side * 0.9 + (nz - 0.5) * 1.6 - 0.15), 0, 0.9)
    alpha = ga[..., 3] / 255 * (1 - bury)
    # тёмная тень вокруг камня (он лежит в породе)
    shadow = Image.fromarray((ga[..., 3]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(2, size * 0.18)))
    sh = np.asarray(shadow).astype(np.float32) / 255 * 0.65
    x0, y0 = int(x - gw / 2), int(y - gh / 2)
    reg = np.asarray(img.crop((x0, y0, x0 + gw, y0 + gh))).astype(np.float32)
    reg = reg * (1 - sh[..., None])
    reg = reg * (1 - alpha[..., None]) + ga[..., :3] * alpha[..., None]
    # неяркий блик
    ctr = np.exp(-(((xx - gw * 0.4) ** 2 + (yy - gh * 0.38) ** 2) / (2 * (size * 0.18) ** 2)))
    reg += ctr[..., None] * alpha[..., None] * np.array([24, 27, 32])
    img.paste(Image.fromarray(np.clip(reg, 0, 255).astype(np.uint8)), (x0, y0))

# очень мелкие «искры» — крошечные осколки, едва заметные
arr = np.asarray(img).astype(np.float32)
for _ in range(34):
    x, y = r.integers(30, W - 30), r.integers(30, H - 30)
    if e[y, x] > 14:
        continue
    s = r.integers(2, 4)
    arr[y - s:y + s, x - s:x + s] += np.array([34, 38, 46]) * r.uniform(0.5, 1.0)
img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
img = img.filter(ImageFilter.GaussianBlur(0.5))
out = sys.argv[1]
img.save(out, quality=82, method=6) if out.endswith('.webp') else img.save(out)
print('ok', placed[:3])
