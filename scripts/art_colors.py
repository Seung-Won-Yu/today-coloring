#!/usr/bin/env python3
"""도안마다 그 그림에 가장 어울리는 여덟 색을 골라 js/data/art-colors.js 에 적는다.

정해 둔 색(assets/guides) 가운데 표지에서 넓게 쓰인 색부터, 서로 뚜렷이 다른 것을 고른다.
색칠 화면은 이 여덟 색을 맨 앞에 두고, 여기서 아침·저녁·밤의 색을 만들어 낸다 (js/utils/moods.js).
쓰는 법: python3 scripts/art_colors.py   (표지를 새로 굽고 나서. Pillow 가 있어야 한다)
"""
import json
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
COUNT = 8
SMALL = (48, 64)
# 이보다 어두우면 윤곽선으로 본다.
INK = 0.3
# 이보다 닮은 색은 하나로 본다.
SAME = 0.045


def to_lab(rgb):
    r, g, b = (v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in (c / 255 for c in rgb))
    l, m, s = (v ** (1 / 3) for v in (
        0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
        0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
        0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b))
    return (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s)


def far(a, b):
    return ((a[0] - b[0]) ** 2 * 0.6 + (a[1] - b[1]) ** 2 * 2 + (a[2] - b[2]) ** 2 * 2) ** 0.5


def read_hex(color):
    return tuple(int(color[at:at + 2], 16) for at in (1, 3, 5))


def choose(art_id):
    guide = json.loads((ROOT / f"assets/guides/{art_id}.json").read_text(encoding="utf-8"))
    labs = {color: to_lab(read_hex(color)) for color, *_ in guide}
    # 표지의 점마다 가장 가까운 색에 한 표씩. 표지에서 안 보이는 작은 칸의 색도 조금은 쳐 준다.
    area = {color: 2 for color in labs}
    cover = Image.open(ROOT / f"assets/images/covers/{art_id}.webp").convert("RGB").resize(SMALL, Image.BOX)
    for pixel in cover.getdata():
        lab = to_lab(pixel)
        if lab[0] >= INK:
            area[min(labs, key=lambda color: far(labs[color], lab))] += 1
    total = sum(area.values())
    picked = [max(area, key=area.get)]
    while len(picked) < COUNT:
        rest = [color for color in labs if min(far(labs[color], labs[other]) for other in picked) > SAME]
        if not rest:
            break
        vivid = lambda color: 0.6 + (labs[color][1] ** 2 + labs[color][2] ** 2) ** 0.5 * 3
        picked.append(max(rest, key=lambda color: min(far(labs[color], labs[other]) for other in picked) * (area[color] / total) ** 0.3 * vivid(color)))
    # 색이 적은 무늬 도안은 넓게 쓰인 색을 옅게, 또 짙게 해서 여덟 개를 채운다.
    for light in (0.55, -0.35):
        for color in sorted(picked[:], key=lambda color: -area.get(color, 0)):
            if len(picked) >= COUNT:
                break
            made = "#" + "".join("%02X" % round(v + (255 - v) * light if light > 0 else v * (1 + light)) for v in read_hex(color))
            if min(far(to_lab(read_hex(made)), labs[other]) for other in picked) > SAME:
                labs[made] = to_lab(read_hex(made))
                picked.append(made)
    # 밝은 색에서 시작해 가장 닮은 색으로 이어 놓는다.
    order = [max(picked, key=lambda color: labs[color][0])]
    while len(order) < len(picked):
        order.append(min((color for color in picked if color not in order), key=lambda color: far(labs[color], labs[order[-1]])))
    return "".join(color[1:] for color in order)


ids = sorted(path.stem for path in (ROOT / "assets/images/covers").glob("*.webp") if (ROOT / f"assets/guides/{path.stem}.json").exists())
lines = ",\n".join(f"  {json.dumps(art_id)}: {json.dumps(choose(art_id))}" for art_id in ids)
(ROOT / "js/data/art-colors.js").write_text(
    "// scripts/art_colors.py 가 만든다. 손으로 고치지 않는다. 도안마다 여덟 색을 여섯 글자씩 이어 적었다.\n"
    f"window.ART_COLORS = {{\n{lines}\n}};\n",
    encoding="utf-8")
print(f"{len(ids)}장의 색을 골랐어요")
