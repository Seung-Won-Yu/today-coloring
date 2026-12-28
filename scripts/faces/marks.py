"""눈코입 35점의 자리를 배운다. 평균 자리에서 벗어난 만큼을 맞힌다."""
from multiprocessing import Pool

import numpy as np

import data
import features
from net import Net

HIDDEN = 56
# 좌우를 뒤집었을 때 서로 바뀌는 점의 번호
FLIP = [5, 4, 6, 7, 1, 0, 2, 3, 13, 12, 11, 10, 9, 8, 14, 15, 17, 16, 19, 18, 20, 21, 22, 23, 24, 26, 25, 28, 27,
        30, 29, 32, 31, 34, 33]


def mean_shape(points):
    mean = points.mean(0)
    for _ in range(4):
        poses = features.fit(points, mean)
        mean = features.unplace(poses, points).mean(0)
        # 두 눈의 가운데를 원점, 두 눈 사이를 1로
        left, right = mean[:2].mean(0), mean[4:6].mean(0)
        origin, across = (left + right) / 2, right - left
        size = across @ across
        down = np.array([-across[1], across[0]])
        mean = np.stack([((mean - origin) @ across) / size, ((mean - origin) @ down) / size], 1)
    # 좌우를 고르게
    return ((mean + mean[FLIP] * [-1, 1]) / 2).astype(np.float32)


FACES = POINTS = MEAN = None


def open_faces(work):
    global FACES, POINTS, MEAN
    FACES = np.load(work / "faces.npy", mmap_mode="r")
    POINTS = np.load(work / "points.npy").astype(np.float32)
    MEAN = np.load(work / "mean.npy")


def prepare(job):
    """자리를 조금씩 어긋나게 오려, 창의 값과 정답(벗어난 만큼)을 만든다."""
    lo, hi, seed, spread = job
    rng = np.random.default_rng(seed)
    patches, targets = [], []
    poses = features.fit(POINTS[lo:hi], MEAN)
    for i in range(lo, hi):
        image = FACES[i].astype(np.float32) / 255
        points, pose = POINTS[i], poses[i - lo].copy()
        if rng.random() < 0.5:
            image = image[:, ::-1].copy()
            points = points[FLIP] * [-1, 1] + [159, 0]
            pose = features.fit(points[None], MEAN)[0]
        scale = np.exp(rng.normal(0, 0.13 * spread))
        turn = rng.normal(0, 0.16 * spread)
        c, s = np.cos(turn) * scale, np.sin(turn) * scale
        a, b = pose[0] * c - pose[1] * s, pose[0] * s + pose[1] * c
        size = np.hypot(pose[0], pose[1])
        middle = features.place(pose, np.array([[0, features.DROP]]))[0] + rng.normal(0, 0.13 * spread, 2) * size
        jittered = np.array([a, b, middle[0] + b * features.DROP, middle[1] - a * features.DROP])
        patches.append(features.cut(image, jittered))
        targets.append(features.unplace(jittered, points) - MEAN)
    return features.feats(np.stack(patches)).astype(np.float16), np.stack(targets).astype(np.float32)


def train(work, say):
    points = np.load(work / "points.npy").astype(np.float32)
    np.save(work / "mean.npy", mean_shape(points))
    n = len(points)
    # 네 번 돌며 만든다. 뒤의 두 번은 덜 어긋나게 해 마지막 맞춤을 배운다.
    jobs = [(lo, min(lo + 500, n), epoch * 1000 + lo, [1, 1, 0.45, 0.45][epoch])
            for epoch in range(4) for lo in range(0, n, 500)]
    with Pool(data.PROCESSES, open_faces, (work,)) as pool:
        made = pool.map(prepare, jobs)
    x = np.concatenate([patches for patches, _ in made]).astype(np.float32)
    y = np.concatenate([targets for _, targets in made]).reshape(len(x), -1)
    say("눈코입 배울 거리", x.shape)
    rng = np.random.default_rng(0)
    # 마지막 1500장(얼굴이 적으면 열에 하나)은 배우지 않고 어긋남을 잰다.
    held = np.arange(len(x)) % n >= n - min(1500, n // 10)
    learn, check = np.where(~held)[0], np.where(held)[0]
    mu = x[learn].mean(0)
    net = Net([x.shape[1], HIDDEN, 64, 70], 1)
    epochs, batch, count = 22, 256, 0
    steps = epochs * len(learn) // batch
    # 눈동자를 뺀 뒤쪽 점(턱, 볼, 입술 옆)은 덜 무겁게 본다.
    point = np.arange(35)
    weight = np.repeat(np.where((point < 24) | (point > 28), 1.0, 0.45), 2).astype(np.float32)
    for epoch in range(epochs):
        rng.shuffle(learn)
        for i in range(0, len(learn) - batch, batch):
            j = learn[i:i + batch]
            count += 1
            acts = net.run(x[j] - mu, True, 0.1, rng)
            grad = np.clip(acts[-1] - y[j], -0.12, 0.12) * weight / batch
            net.step(acts, grad, 2e-3 * (0.5 + 0.5 * np.cos(np.pi * min(1, count / steps))) + 1e-5)
        if epoch % 5 == 4 or epoch == epochs - 1:
            miss = (net.run(x[check] - mu) - y[check]).reshape(-1, 35, 2)
            error = 100 * np.hypot(miss[..., 0], miss[..., 1])[:, :24].mean()
            say("눈코입", epoch, "평균 어긋남(두 눈 사이의 %)", round(error, 2))
    np.savez(work / "marks.npz", *net.params, mu=mu)
