#!/usr/bin/env python3
"""표지마다 위, 가운데, 아래의 색을 뽑아 js/data/cover-tones.js 에 적는다.

그림이 오기 전에 그 색으로 자리를 채워 두면 어두운 벽에 흰 네모가 번쩍이지 않는다.
쓰는 법: python3 scripts/cover_tones.py   (표지를 새로 굽고 나서. Pillow 가 있어야 한다)
"""
import json
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
BANDS = 3


def read_tones(path):
    small = Image.open(path).convert("RGB").resize((1, BANDS), Image.BOX)
    return "".join("%02x%02x%02x" % small.getpixel((0, y)) for y in range(BANDS))


covers = sorted((ROOT / "assets/images/covers").glob("*.webp"))
tones = {path.stem: read_tones(path) for path in covers}
lines = ",\n".join(f"  {json.dumps(name)}: {json.dumps(tone)}" for name, tone in tones.items())
(ROOT / "js/data/cover-tones.js").write_text(
    "// scripts/cover_tones.py 가 만든다. 손으로 고치지 않는다.\n"
    f"window.COVER_TONES = {{\n{lines}\n}};\n",
    encoding="utf-8")
print(f"{len(tones)}장의 색을 적었어요")
