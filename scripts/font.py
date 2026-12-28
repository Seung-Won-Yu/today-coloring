#!/usr/bin/env python3
"""앱에 나오는 글자만 담은 글꼴(assets/fonts/today-sans.woff2)을 만든다.

쓰는 법: python3 scripts/font.py PretendardVariable.woff2
  원본은 Pretendard 1.3.9 가변 글꼴이다 (SIL Open Font License 1.1). fonttools 와 brotli 가 있어야 한다.
  글자를 줄인 글꼴이므로 이름을 바꾸고, 저작권과 라이선스 표시는 글꼴 안에 그대로 둔다.
  다시 만들면 css/foundation/base.css 의 @font-face 주소에 붙은 v 를 올린다.
"""
import pathlib
import subprocess
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/fonts"
FAMILY = "Today Sans"
WEIGHTS = (500, 800)
# 이름표에서 글꼴 이름이 들어가는 자리
NAME_IDS = {1: FAMILY, 3: FAMILY + " 1", 4: FAMILY, 6: FAMILY.replace(" ", ""), 16: FAMILY, 25: FAMILY.replace(" ", "")}

chars = subprocess.run(["node", str(ROOT / "scripts/font-chars.mjs")], check=True, capture_output=True, text=True).stdout.strip()
font = TTFont(sys.argv[1])
options = subset.Options()
options.layout_features = ["kern", "tnum", "calt", "ccmp", "mark", "mkmk", "locl"]
options.name_IDs = ["*"]
options.notdef_outline = True
options.hinting = False
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=[*range(32, 127), *map(ord, chars)])
subsetter.subset(font)
font = instancer.instantiateVariableFont(font, {"wght": WEIGHTS})
for record in list(font["name"].names):
    if record.nameID in NAME_IDS:
        font["name"].setName(NAME_IDS[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
missing = "".join(char for char in chars if ord(char) not in font.getBestCmap())
font.flavor = "woff2"
OUT.mkdir(exist_ok=True)
font.save(OUT / "today-sans.woff2")
(OUT / "chars.txt").write_text(chars + "\n", encoding="utf-8")
print(f"{len(chars)}자, {(OUT / 'today-sans.woff2').stat().st_size // 1024}KB", f"원본에 없는 글자: {missing}" if missing else "")
