# 장면 도안의 밑그림 명암을 굽는다: assets/shades/<도안>.webp
# 쓰는 법: python3 scripts/shades.py [도안 …]     (이름을 주지 않으면 전부)
# 그림자가 진 자리일수록 짙은 회색인 그림 한 장(672×900)이고, 앱은 칠한 색 위에 그대로 곱한다 (js/utils/relight.js).
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

from lights import H, ROOT, W, smooth

OUT = ROOT / 'assets/shades'
SIZE = (672, 900)
# 가장 짙은 그늘의 색. 조금 푸른 회색이라야 위에 얹은 색이 탁해지지 않는다.
DARK = np.array([0.36, 0.375, 0.485])
# 빛의 밝기가 이만큼이면 가장 짙은 그늘로 본다 (화면에서 보이는 밝기, 가장 밝은 자리가 1)
FLOOR = 0.36
NOOKS = ((5, 0.3), (13, 0.4), (28, 0.4))
# 전체가 이보다 어두우면(0 가장 짙음 ~ 1 흼, 물건이 있는 자리의 평균) 밝혀서 맞춘다. 그러지 않으면 얹은 색이 죽는다.
LIGHTEST_MEAN = 0.62
# 폭이 이보다 좁은 조각(px)은 도안에 선으로 남지 않아, 빈자리에 줄무늬만 뜬다. 둘레에 묻는다.
SLIVER = 9


def shoot(art):
    made = subprocess.run(['node', str(ROOT / 'scripts/lineart/shades.mjs'), art], stdout=subprocess.PIPE, check=True).stdout
    values = np.frombuffer(made, np.float32).astype(np.float64)
    size = W * H
    return values[:3 * size].reshape(H, W, 3), values[3 * size:4 * size].reshape(H, W), values[4 * size:].reshape(H, W)


def shift(image, dx, dy):
    rows = np.clip(np.arange(H) + dy, 0, H - 1)
    columns = np.clip(np.arange(W) + dx, 0, W - 1)
    return image[rows][:, columns]


# 물건이 맞닿은 구석의 그늘. 마주 보는 두 이웃이 모두 앞으로 나와 있으면 움푹한 자리다.
# 멀리 떨어진 앞 물건의 둘레에는 그늘이 지지 않게, 깊이가 많이 벌어진 이웃은 치지 않는다.
def find_nooks(depth, step):
    shade = np.zeros((H, W))
    for radius, weight in NOOKS:
        reach = radius * step
        found = np.zeros((H, W))
        for turn in np.arange(8) * np.pi / 8:
            dx, dy = int(round(np.cos(turn) * radius)), int(round(np.sin(turn) * radius))
            near = [depth - shift(depth, side * dx, side * dy) for side in (1, -1)]
            is_close = (np.abs(near[0]) < reach * 5) & (np.abs(near[1]) < reach * 5)
            found += np.where(is_close, np.clip((near[0] + near[1]) / (2 * reach), 0, 1), 0)
        shade += weight * found / 8
    return smooth(shade, 2)


def spread(image, pick):
    half = SLIVER // 2
    for axis in ((1, 0), (0, 1)):
        image = pick.reduce([shift(image, axis[0] * k, axis[1] * k) for k in range(-half, half + 1)])
    return image


def bury_slivers(image):
    closed = spread(spread(image, np.maximum), np.minimum)
    return spread(spread(closed, np.minimum), np.maximum)


def bake(art):
    light, depth, step = shoot(art)
    is_open = light[..., 0] < 0
    level = light[..., 0] * 0.3 + light[..., 1] * 0.55 + light[..., 2] * 0.15
    far = np.isfinite(depth)
    depth = np.where(far, depth, depth[far].max() * 2 if far.any() else 1)
    step = np.where(np.isfinite(step), step, 1)
    seen = np.clip(level / np.percentile(level[~is_open], 88), 0, 1) ** (1 / 2.2)
    seen = np.where(is_open, 1, seen * (1 - 0.6 * find_nooks(depth, step)))
    share = np.clip((smooth(bury_slivers(seen), 1) - FLOOR) / (1 - FLOOR), 0, 1)
    mean = share[~is_open].mean()
    if mean < LIGHTEST_MEAN:
        share = share ** (np.log(LIGHTEST_MEAN) / np.log(mean))
    picture = Image.fromarray(np.round(255 * (DARK + (1 - DARK) * share[..., None])).astype(np.uint8))
    file = OUT / f'{art}.webp'
    picture.resize(SIZE, Image.LANCZOS).save(file, quality=68, method=6)
    print(f'{file.name}  {file.stat().st_size / 1024:.1f}KB', flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    known = subprocess.run(['node', str(ROOT / 'scripts/lineart/shades.mjs'), '--list'], stdout=subprocess.PIPE, check=True, text=True).stdout.split()
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(bake, sys.argv[1:] or known))
