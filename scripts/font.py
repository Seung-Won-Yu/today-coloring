#!/usr/bin/env python3
"""앱에 나오는 글자만 담은 글꼴(assets/fonts/)을 만든다. 첫 화면에 보이는 글자와 나머지를 두 파일로 나눠, 처음에는 앞의 것만 받게 한다.

쓰는 법: python3 scripts/font.py PretendardVariable.woff2
  원본은 Pretendard 1.3.9 가변 글꼴이다 (SIL Open Font License 1.1). fonttools 와 brotli 가 있어야 한다.
  글자를 줄인 글꼴이므로 이름을 바꾸고, 저작권과 라이선스 표시는 글꼴 안에 그대로 둔다.
  css/foundation/base.css 의 @font-face 도 함께 고친다. 끝나면 node scripts/stamp.mjs 를 돌린다.
"""
import hashlib
import pathlib
import re
import subprocess
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/fonts"
CSS = ROOT / "css/foundation/base.css"
FAMILY = "Today Sans"
WEIGHTS = (500, 800)
# 이름표에서 글꼴 이름이 들어가는 자리
NAME_IDS = {1: FAMILY, 3: FAMILY + " 1", 4: FAMILY, 6: FAMILY.replace(" ", ""), 16: FAMILY, 25: FAMILY.replace(" ", "")}

first, rest = subprocess.run(["node", str(ROOT / "scripts/font-chars.mjs")], check=True, capture_output=True, text=True).stdout.splitlines()
# 첫 화면에는 숫자와 문장 부호만 나오고 영문자는 나오지 않는다.
ascii_codes = range(32, 127)
letters = [code for code in ascii_codes if chr(code).isalpha()]
PARTS = {"today-sans-first": [*(code for code in ascii_codes if code not in letters), *map(ord, first)], "today-sans-rest": [*letters, *map(ord, rest)]}


def pack(codes):
    font = TTFont(sys.argv[1])
    options = subset.Options()
    options.layout_features = ["kern", "tnum", "calt", "ccmp", "mark", "mkmk", "locl"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    options.hinting = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=codes)
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": WEIGHTS})
    for record in list(font["name"].names):
        if record.nameID in NAME_IDS:
            font["name"].setName(NAME_IDS[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
    font.flavor = "woff2"
    return font


def to_ranges(codes):
    """[0xAC00, 0xAC01, 0xAC04] -> "U+AC00-AC01,U+AC04" """
    runs = []
    for code in sorted(codes):
        if runs and runs[-1][1] == code - 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ",".join(f"U+{start:X}" if start == end else f"U+{start:X}-{end:X}" for start, end in runs)


OUT.mkdir(exist_ok=True)
faces = []
for name, codes in PARTS.items():
    path = OUT / f"{name}.woff2"
    font = pack(codes)
    missing = "".join(chr(code) for code in codes if code not in font.getBestCmap())
    font.save(path)
    version = hashlib.sha256(path.read_bytes()).hexdigest()[:8]
    faces.append(f'@font-face {{ font-family:"{FAMILY}"; src:url("../../assets/fonts/{path.name}?v={version}") format("woff2"); font-weight:{WEIGHTS[0]} {WEIGHTS[1]}; font-display:swap; unicode-range:{to_ranges(codes)}; }}')
    print(f"{path.name}: {len(codes)}자, {path.stat().st_size // 1024}KB", f"원본에 없는 글자: {missing}" if missing else "")
(OUT / "chars.txt").write_text(first + "\n" + rest + "\n", encoding="utf-8")
css, count = re.subn(rf'(?:@font-face \{{ font-family:"{FAMILY}".*\n)+', lambda _: "\n".join(faces) + "\n", CSS.read_text(encoding="utf-8"))
if count != 1:
    sys.exit("css/foundation/base.css 에서 @font-face 를 찾지 못했다")
CSS.write_text(css, encoding="utf-8")
