# 장면 도안의 노을과 밤을 빛 지도로 굽는다: assets/lights/<도안>-<시간>.webp
# 쓰는 법: python3 scripts/lights.py [도안 …]     (이름을 주지 않으면 전부)
# 빛의 설정은 scripts/lineart/scenes/lights.mjs, 앱에서 입히는 계산은 js/utils/relight.js 다. 칸과 부호화를 바꾸면 둘을 함께 고친다.
# 지도 한 장(448×2100)은 위에서부터: 칠한 색에 곱할 빛 / 스스로 내는 빛 / 색을 빼는 정도 / 번지는 빛(224×300, 왼쪽)
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/lights'
W, H = 896, 1200
MOST, CURVE = 2.6, 1 / 2.2
TIMES = ('dusk', 'night')


def smooth(image, radius):
    for _ in range(2):
        for axis in (0, 1):
            pad = [(0, 0)] * image.ndim
            pad[axis] = (radius + 1, radius)
            total = np.cumsum(np.pad(image, pad, mode='edge'), axis=axis, dtype=np.float64)
            count = total.shape[axis]
            image = (np.take(total, range(2 * radius + 1, count), axis) - np.take(total, range(0, count - 2 * radius - 1), axis)) / (2 * radius + 1)
    return image


def shoot(art, time):
    made = subprocess.run(['node', str(ROOT / 'scripts/lineart/lights.mjs'), art, time], stdout=subprocess.PIPE, check=True).stdout
    values = np.frombuffer(made, np.float32).astype(np.float64)
    size = W * H
    return values[:3 * size].reshape(H, W, 3), values[3 * size:6 * size].reshape(H, W, 3), values[6 * size:7 * size].reshape(H, W), values[7 * size:].astype(int)


def halve(image, by=2):
    return image.reshape(H // by, by, W // by, by, -1).mean((1, 3))


def encode(image):
    return np.round(np.clip(image / MOST, 0, 1) ** CURVE * 255).astype(np.uint8)


def bake(art):
    day, _, _, cells = shoot(art, 'day')
    # 낮의 빛은 칸마다 고르게 본다. 한 칸은 한 가지 색으로 칠하기 때문이다.
    count = np.bincount(cells)
    base = np.stack([np.bincount(cells, day[..., k].ravel()) / count for k in range(3)], 1)[cells].reshape(H, W, 3)
    base = smooth(base, 1)
    for time in TIMES:
        light, glow, mono, _ = shoot(art, time)
        ratio = (smooth(light, 2) + 0.02) / np.maximum(base + 0.02, 0.12)
        bloom = smooth(glow, 8) * 0.45 + smooth(glow, 30) * 0.8
        sheet = np.zeros((2100, W // 2, 3), np.uint8)
        sheet[:600] = encode(halve(ratio))
        sheet[600:1200] = encode(halve(glow))
        sheet[1200:1800] = np.round(halve(mono) * 255).astype(np.uint8)
        sheet[1800:, :W // 4] = encode(halve(bloom, 4))
        file = OUT / f'{art}-{time}.webp'
        Image.fromarray(sheet).save(file, quality=72, method=6)
        print(f'{file.name}  {file.stat().st_size / 1024:.1f}KB', flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    known = subprocess.run(['node', str(ROOT / 'scripts/lineart/lights.mjs'), '--list'], stdout=subprocess.PIPE, check=True, text=True).stdout.split()
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(bake, sys.argv[1:] or known))
