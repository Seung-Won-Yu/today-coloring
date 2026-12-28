"""창 하나가 얼굴다운지 배운다. 사진에서 헷갈린 자리를 모아 가며 일곱 번 되풀이한다."""
import random
from multiprocessing import Pool

import cv2
import numpy as np

import data
import features
from net import Net

HIDDEN = 32
ROUNDS = 7

FACES = POINTS = MEAN = BACK = None


def open_work(work):
    global FACES, POINTS, MEAN, BACK
    FACES = np.load(work / "faces.npy", mmap_mode="r")
    POINTS = np.load(work / "points.npy").astype(np.float32)
    MEAN = np.load(work / "mean.npy")
    BACK = np.load(work / "back.npy", mmap_mode="r")
    cv2.setNumThreads(1)


def positives(lo):
    """그린 얼굴 500장에서 (얼굴인 창, 자리가 어긋난 창)"""
    rng = np.random.default_rng(lo)
    good, bad = [], []
    hi = min(lo + 500, len(POINTS))
    poses = features.fit(POINTS[lo:hi], MEAN)
    for i in range(lo, hi):
        image = FACES[i].astype(np.float32) / 255
        pose = poses[i - lo]
        size = np.hypot(pose[0], pose[1])

        def at(scale, turn, dx, dy):
            c, s = np.cos(turn) * scale, np.sin(turn) * scale
            a, b = pose[0] * c - pose[1] * s, pose[0] * s + pose[1] * c
            middle = features.place(pose, np.array([[0, features.DROP]]))[0] + np.array([dx, dy]) * size
            moved = np.array([a, b, middle[0] + b * features.DROP, middle[1] - a * features.DROP])
            return features.cut(image, moved)

        good.append(at(np.exp(rng.normal(0, 0.05)), rng.normal(0, 0.12), *rng.normal(0, 0.06, 2)))
        # 자리나 크기나 기울기가 어긋난 얼굴은 얼굴이 아닌 것으로 배운다
        kind = rng.integers(3)
        way = rng.uniform(0, 6.28)
        if kind == 0:
            wrong = at(1, 0, np.cos(way) * rng.uniform(0.55, 1.2), np.sin(way) * rng.uniform(0.55, 1.2))
        elif kind == 1:
            wrong = at(rng.choice([0.5, 0.58, 1.6, 1.8]), 0, *rng.normal(0, 0.2, 2))
        else:
            wrong = at(1, rng.uniform(0.8, 5.4), 0, 0)
        bad.append(wrong)
    return features.feats(np.stack(good)).astype(np.float16), features.feats(np.stack(bad)).astype(np.float16)


def negatives(seed):
    """뒷배경 조각에서 아무렇게나 고른 창 500개"""
    rng = np.random.default_rng(seed)
    patches = []
    for _ in range(500):
        gray = BACK[rng.integers(len(BACK))].astype(np.float32) / 255
        size = rng.uniform(0.6, 1.9)
        turn = rng.uniform(0, 6.28)
        center = rng.uniform(50, 110, 2)
        k = size * 72 / 2.6
        pose = np.array([np.cos(turn) * k * 0.9, np.sin(turn) * k * 0.9, center[0], center[1]])
        patches.append(features.cut(gray, pose))
    return features.feats(np.stack(patches)).astype(np.float16)


def hard(job):
    """지금까지 배운 것이 사진에서 얼굴로 잘못 본 창을 점수가 높은 것부터 14개까지"""
    path, line, net, mu, seed = job
    gray = data.load(path)
    if gray is None:
        return np.zeros((0, features.LENGTH), np.float16)
    rng = np.random.default_rng(seed)
    scale = 520 / max(gray.shape)
    if scale < 1:
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    levels = features.levels(gray)
    angle = rng.uniform(-0.5, 0.5) if rng.random() < 0.6 else rng.uniform(0, 6.28)
    scales = list(rng.choice(levels, min(len(levels), 6), replace=False)) if levels else None
    x, _, scores = features.windows(gray, angle, line, -1.0 if net else 0, scales)
    if len(x) == 0:
        return x.astype(np.float16)
    values = net.run(x - mu)[:, 0] if net else scores
    best = np.argsort(-values)[:14]
    return x[best[values[best] > -1.5]].astype(np.float16)


def logistic(net, x, y, mu, epochs, rate, decay, rng):
    n, count = len(x), 0
    steps = epochs * n // 256
    for _ in range(epochs):
        order = rng.permutation(n)
        for i in range(0, n - 256, 256):
            j = order[i:i + 256]
            count += 1
            acts = net.run(x[j].astype(np.float32) - mu, True)
            grad = 1 / (1 + np.exp(-np.clip(acts[-1][:, 0], -30, 30))) - y[j]
            grad /= 256
            lr = rate * (0.5 + 0.5 * np.cos(np.pi * min(1, count / steps))) + 1e-6
            net.step(acts, grad[:, None].astype(np.float32), lr, decay)


def train(photos, work, say):
    paths = [path for path, _ in photos]
    random.Random(2).shuffle(paths)
    rng = np.random.default_rng(0)
    count = len(np.load(work / "points.npy", mmap_mode="r"))
    with Pool(data.PROCESSES, open_work, (work,)) as pool:
        made = pool.map(positives, range(0, count, 500))
        good = np.concatenate([a for a, _ in made])
        bad = np.concatenate([b for _, b in made] + pool.map(negatives, range(120)))
        say("얼굴 찾기 배울 거리", good.shape, bad.shape)
        mu = good.astype(np.float32).mean(0) * 0.5 + bad[:40000].astype(np.float32).mean(0) * 0.5
        for turn in range(ROUNDS):
            x = np.concatenate([good, bad])
            y = np.r_[np.ones(len(good)), np.zeros(len(bad))].astype(np.float32)
            straight = Net([features.LENGTH, 1], turn)
            logistic(straight, x, y, mu, 3, 2e-3, 3e-3, rng)
            line = (straight.params[0][:, 0], straight.params[1][0], mu)
            net = Net([features.LENGTH, HIDDEN, 1], turn)
            logistic(net, x, y, mu, 5, 1.5e-3, 1e-3, rng)
            low = [np.percentile(model.run(good.astype(np.float32) - mu)[:, 0], [2, 10]).round(1)
                   for model in (straight, net)]
            say("얼굴 찾기", turn, "얼굴 점수 낮은 쪽 2%·10%", *low, "아닌 것 수", len(bad))
            np.savez(work / "find.npz", *net.params, w=line[0], b=line[1], mu=mu)
            if turn == ROUNDS - 1:
                break
            # 회마다 다음 사진 1100장을 본다. 사진이 적으면 처음부터 다시 돈다. 첫 회는 직선만으로 고른다.
            jobs = [(paths[(turn * 420 + i) % len(paths)], line, net if turn else None, mu, turn * 9999 + i)
                    for i in range(1100)]
            found = np.concatenate(pool.map(hard, jobs, chunksize=6))
            say("헷갈린 것", len(found))
            # 적게 모인 회에는 두 번 넣어 무게를 준다.
            bad = np.concatenate([bad, found, found] if len(found) < 8000 else [bad, found])
