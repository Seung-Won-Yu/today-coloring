#!/usr/bin/env python3
"""표지마다 위, 가운데, 아래의 색과 주된 색의 방향을 뽑아 js/data/cover-tones.js 에 적는다.

위아래 색은 그림이 오기 전에 자리를 채워 어두운 벽에 흰 네모가 번쩍이지 않게 한다.
주된 색의 방향(0~359)은 첫 화면의 벽에 그림을 색이 이어지는 차례로 걸 때 쓴다.
쓰는 법: python3 scripts/cover_tones.py   (표지를 새로 굽고 나서. Pillow 와 numpy 가 있어야 한다)
"""
import json
import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
BANDS = 3
TO_XYZ = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]) / [[0.9505], [1.0], [1.089]]


def read_tones(image):
    small = image.resize((1, BANDS), Image.BOX)
    return "".join("%02x%02x%02x" % small.getpixel((0, y)) for y in range(BANDS))


def read_hue(image):
    """색의 방향마다 맑기를 모아 가장 높은 봉우리를 그 그림의 색으로 본다. 평균을 내면 회색이 된다."""
    rgb = np.asarray(image.resize((60, 80), Image.BOX), float) / 255
    linear = np.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
    x, y, z = np.moveaxis(np.cbrt(linear @ TO_XYZ.T), -1, 0)
    a, b = 500 * (x - y), 200 * (y - z)
    turns = np.zeros(360)
    np.add.at(turns, (np.degrees(np.arctan2(b, a)) % 360).astype(int).ravel(), (np.hypot(a, b) ** 1.5).ravel())
    near = np.exp(-0.5 * (np.arange(-60, 61) / 18) ** 2)
    return int(np.convolve(np.r_[turns[-60:], turns, turns[:60]], near, "valid").argmax())


images = {path.stem: Image.open(path).convert("RGB") for path in sorted((ROOT / "assets/images/covers").glob("*.webp"))}


def write(name, read):
    lines = ",\n".join(f"  {json.dumps(key)}: {json.dumps(read(image))}" for key, image in images.items())
    return f"window.{name} = {{\n{lines}\n}};\n"


(ROOT / "js/data/cover-tones.js").write_text(
    "// scripts/cover_tones.py 가 만든다. 손으로 고치지 않는다.\n" + write("COVER_TONES", read_tones) + write("COVER_HUES", read_hue),
    encoding="utf-8")
print(f"{len(images)}장의 색을 적었어요")
