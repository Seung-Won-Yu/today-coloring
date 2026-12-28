#!/usr/bin/env python3
"""얼굴을 찾고 눈코입을 짚는 작은 신경망을 처음부터 가르쳐 js/data/face-model.js 를 만든다.

쓰는 법: python3 scripts/faces/train.py <얼굴 없는 사진이 든 폴더> [--work 작업 폴더] [--faces 50000] [--out 결과.js]
필요한 것: python3, numpy, opencv-python  (이 도구에만 쓰고, 앱에는 들어가지 않는다)
걸리는 시간: 14코어 맥에서 얼굴 5만 장이면 15분 안팎. --faces 2000 이면 몇 분 안에 끝까지 돌아본다.
  작업 폴더에는 중간 파일이 2GB 남짓 쌓이고 지우지 않으며, 메모리는 8GB 넘게 있는 것이 좋다.

사진은 하위 폴더까지 읽는다. 얼굴(그림·아이콘 포함)이 든 사진은 미리 빼야 한다. 순서는 다음과 같다.
  1. 사진 조각을 오려 뒷배경과 '얼굴 아닌 것'으로 쓴다.
  2. 그 위에 코드로 얼굴을 그린다(draw.py). 실제 사람의 사진으로는 가르치지 않는다.
  3. 눈코입 35점의 자리를 배운다(marks.py).
  4. 창 하나가 얼굴다운지 배우고, 사진에서 헷갈린 자리를 모아 다시 배운다(find.py).
  5. 배운 값을 줄여 js 파일로 적는다(pack.py).
"""
import argparse
import tempfile
import time
from pathlib import Path

import data
import find
import marks
import pack

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description="얼굴 찾기 모델을 가르친다")
    parser.add_argument("photos", type=Path, help="얼굴 없는 사진이 든 폴더")
    parser.add_argument("--work", type=Path, help="중간 파일을 둘 폴더 (비우면 임시 폴더)")
    parser.add_argument("--faces", type=int, default=50000, help="그려 낼 얼굴 수 (250장 단위로 올림)")
    parser.add_argument("--out", type=Path, default=ROOT / "js/data/face-model.js", help="결과 파일")
    args = parser.parse_args()
    photos = data.list_photos(args.photos)
    if not photos:
        raise SystemExit(f"그림 파일이 없습니다: {args.photos}")
    # 그보다 적으면 눈코입 학습의 첫 묶음(256개)도 채우기 어렵고 결과를 볼 뜻이 없다.
    if args.faces < 500:
        raise SystemExit("--faces 는 500 이상이어야 합니다.")
    work = args.work or Path(tempfile.mkdtemp(prefix="faces-"))
    work.mkdir(parents=True, exist_ok=True)
    start = time.time()

    def say(*words):
        print(*words, f"({round(time.time() - start)}초)", flush=True)

    say("작업 폴더", work)
    say("사진", len(photos), "장, 뒷배경 조각", data.make_backgrounds(photos, work))
    say("그린 얼굴", data.make_faces(args.faces, work))
    marks.train(work, say)
    find.train(photos, work, say)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    say("적음", args.out, pack.write(work, args.out), "자")


if __name__ == "__main__":
    main()
