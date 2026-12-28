#!/usr/bin/env python3
"""도안 한 장에서 앱이 쓰는 다섯 파일을 만든다.

쓰는 법: python3 scripts/add_artwork.py 원본그림.png 41
필요한 것: pip install pillow numpy  (이 도구에만 쓰고, 앱에는 들어가지 않는다)

원본은 압축으로 뭉개지지 않은 그림이어야 한다. 검은 선으로 닫힌 흰 자리가 칠할 칸이 된다.
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MAX_SIDE = 1500
HARD_LINE_LUMINANCE = 112
LINE_CHROMA_LIMIT = 72
LINE_WHITE_POINT = 248
LINE_GAIN = 1.38


def load(path):
    image = Image.open(path).convert("RGBA")
    page = Image.new("RGBA", image.size, "white")
    page.alpha_composite(image)
    page = page.convert("RGB")
    page.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
    return page


def near(mask, radius=2):
    height, width = mask.shape
    padded = np.pad(mask, radius)
    result = np.zeros_like(mask)
    for dy in range(2 * radius + 1):
        for dx in range(2 * radius + 1):
            if (dy, dx) != (radius, radius):
                result |= padded[dy:dy + height, dx:dx + width]
    return result


def split_line_and_paper(page):
    """선의 진하기(0~255)와, 칠할 수 있는 자리(흰 바탕과 선의 흐린 가장자리)를 나눈다."""
    rgb = np.asarray(page, dtype=np.float32)
    low, high = rgb.min(axis=2), rgb.max(axis=2)
    chroma = high - low
    luminance = rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114
    paper = (low > 238) & (luminance > 247) & (chroma < 28)
    core = (luminance <= HARD_LINE_LUMINANCE) & (chroma <= LINE_CHROMA_LIMIT)
    strength = np.clip(np.rint((LINE_WHITE_POINT - luminance) * LINE_GAIN), 0, 255)
    almost_white = (low >= 246) & (luminance >= 248) & (chroma <= 18)
    edge = ~core & ~almost_white & (chroma <= LINE_CHROMA_LIMIT) & (luminance < LINE_WHITE_POINT) & near(core) & (strength > 0)
    return np.where(core | edge, strength, 0).astype(np.uint8), paper | edge


def label_cells(mask):
    """이어진 자리끼리 같은 번호를 준다."""
    height, width = mask.shape
    todo = mask.ravel().tolist()
    labels = np.zeros(height * width, dtype=np.uint32)
    count = 0
    for start in np.flatnonzero(mask.ravel()).tolist():
        if not todo[start]:
            continue
        count += 1
        todo[start] = False
        queue, cell = deque([start]), []
        while queue:
            pos = queue.popleft()
            cell.append(pos)
            x = pos % width
            for step, inside in ((1, x < width - 1), (-1, x > 0), (width, pos < (height - 1) * width), (-width, pos >= width)):
                if inside and todo[pos + step]:
                    todo[pos + step] = False
                    queue.append(pos + step)
        labels[cell] = count
    if count > 0xFFFF:
        raise SystemExit("칸이 너무 많습니다. 원본에 잡티가 있는지 확인하세요.")
    return labels.reshape(height, width), count


def main():
    if len(sys.argv) != 3 or not sys.argv[2].isdigit():
        raise SystemExit(__doc__)
    name = f"vertical-{int(sys.argv[2]):02d}.webp"
    page = load(sys.argv[1])
    line, mask = split_line_and_paper(page)
    labels, count = label_cells(mask)

    def save(image, folder, **options):
        path = ROOT / "assets" / folder / name
        image.save(path, "WEBP", method=6, **options)
        print(f"{path.relative_to(ROOT)}  {path.stat().st_size // 1024}KB")

    def resized(width):
        return page.resize((width, round(page.height * width / page.width)), Image.Resampling.LANCZOS)

    save(page, "images/artworks", quality=90, use_sharp_yuv=True)
    save(resized(269), "images/thumbs", quality=80, use_sharp_yuv=True)
    save(resized(538), "images/thumbs-2x", quality=76, use_sharp_yuv=True)
    # 선과 칸 번호는 한 값도 달라지면 안 되므로 무손실로 저장한다. 칸 번호는 R(아래 8비트)과 G(위 8비트)에 나눠 담는다.
    save(Image.fromarray(np.dstack([line] * 3)), "linelayers/paint", lossless=True)
    save(Image.fromarray(np.dstack([labels & 255, labels >> 8, labels * 0]).astype(np.uint8)), "regionmaps/paint", lossless=True)
    print(f"{page.width}x{page.height}, 나뉜 자리 {count}개. 이제 js/data/artworks.js 의 ARTWORK_IDS 와 ARTWORK_META 에 {int(sys.argv[2]):02d} 번을 더하세요.")


if __name__ == "__main__":
    main()
