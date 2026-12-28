"""배운 값을 -127~127 로 줄여 js/data/face-model.js 로 적는다.

train.py 가 마지막에 부른다. 작업 폴더가 남아 있으면 다시 적기만 할 수도 있다:
  python3 scripts/faces/pack.py <작업 폴더> <결과.js>
"""
import base64
import sys
from pathlib import Path

import numpy as np

TEXT = """// 얼굴을 찾고 눈코입의 자리를 짚는 작은 신경망의 값. 쓰는 곳은 js/utils/face-finder.js
// 코드로 그려 낸 얼굴로 가르쳤고 실제 사람의 사진은 쓰지 않았다. 만드는 도구는 scripts/faces
(function(root) {
  root.FaceModel = {
    // 창 하나가 얼굴다운지: 직선으로 거르기(line)와 신경망(net)
    line: %s,
    net: %s,
    // 눈코입 35점이 평균 자리에서 벗어난 만큼
    marks: %s,
    // 평균 얼굴. 두 눈의 가운데가 원점이고 두 눈 사이가 1이다.
    mean: %s
  };
})(typeof window === "undefined" ? self : window);
"""


def base64_of(array):
    return base64.b64encode(array.tobytes()).decode()


def pack(layers):
    """[(가중치, 치우침)] → js 객체 글. 가중치는 나가는 값마다 배율을 하나씩 둔다."""
    weights, scales, biases = [], [], []
    for w, b in layers:
        scale = np.maximum(np.abs(w).max(0), 1e-9) / 127
        weights.append(np.round(w / scale).astype(np.int8).T.reshape(-1))
        scales.append(scale.astype(np.float32))
        biases.append(b.astype(np.float32))
    sizes = [layers[0][0].shape[0]] + [w.shape[1] for w, _ in layers]
    blobs = tuple(base64_of(np.concatenate(part)) for part in (weights, scales, biases))
    return '{ sizes: %s, weights: "%s", scales: "%s", bias: "%s" }' % ((sizes,) + blobs)


def layers_of(saved):
    """입력에서 평균(mu)을 빼는 일을 첫 층의 치우침에 넣어 앱에서는 빼지 않게 한다."""
    params = [saved[f"arr_{i}"] for i in range(sum(name.startswith("arr") for name in saved.files))]
    mu = saved["mu"]
    layers = [[params[i], params[i + 1]] for i in range(0, len(params), 2)]
    # 맥의 Accelerate 는 값이 멀쩡해도 행렬곱에서 경고를 낸다.
    with np.errstate(divide="ignore", over="ignore", invalid="ignore"):
        layers[0][1] = layers[0][1] - mu @ layers[0][0]
    return layers


def write(work, out):
    found = np.load(work / "find.npz")
    marks = np.load(work / "marks.npz")
    mean = [[round(float(a), 3), round(float(b), 3)] for a, b in np.load(work / "mean.npy")]
    line = [[found["w"][:, None], np.array([found["b"] - found["mu"] @ found["w"]])]]
    text = TEXT % (pack(line), pack(layers_of(found)), pack(layers_of(marks)), mean)
    Path(out).write_text(text, encoding="utf-8")
    return len(text)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("쓰는 법: python3 scripts/faces/pack.py <작업 폴더> <결과.js>")
    print(write(Path(sys.argv[1]), sys.argv[2]), "자")
