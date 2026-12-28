"""배울 거리: 얼굴 없는 사진에서 오린 조각과, 그 위에 그려 낸 얼굴."""
import os
import random
import zlib
from multiprocessing import Pool

import cv2
import numpy as np

import draw

PROCESSES = max(1, (os.cpu_count() or 4) - 3)
SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}
FACES_PER_JOB = 250


def list_photos(folder):
    """(경로, 폴더 안에서의 이름) 목록. 이름순이라 같은 폴더면 늘 같은 순서다."""
    found = sorted(path for path in folder.rglob("*") if path.suffix.lower() in SUFFIXES and path.is_file())
    return [(str(path), path.relative_to(folder).as_posix()) for path in found]


def load(path):
    """앱처럼 밝기의 세제곱근으로 읽는다. 너무 작거나 밋밋한 그림은 None"""
    image = cv2.imread(path, cv2.IMREAD_COLOR)
    if image is None or min(image.shape[:2]) < 200:
        return None
    scale = 900 / max(image.shape[:2])
    if scale < 1:
        image = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    light = (image[..., 2] * 0.299 + image[..., 1] * 0.587 + image[..., 0] * 0.114) / 255
    gray = np.cbrt(light).astype(np.float32)
    return gray if gray.std() > 0.06 else None


def crops(photo):
    """사진 한 장에서 160px 조각을 12개까지 오린다."""
    path, name = photo
    gray = load(path)
    if gray is None:
        return []
    # 이름에서 씨앗을 뽑아, 다시 돌려도 같은 조각이 나온다.
    rng = np.random.default_rng(zlib.crc32(name.encode()))
    out = []
    for _ in range(12):
        size = int(rng.uniform(90, min(gray.shape) * 0.95)) if min(gray.shape) > 120 else min(gray.shape) - 1
        y, x = rng.integers(0, gray.shape[0] - size + 1), rng.integers(0, gray.shape[1] - size + 1)
        crop = cv2.resize(gray[y:y + size, x:x + size], (160, 160), interpolation=cv2.INTER_AREA)
        if crop.std() > 0.02:
            out.append((crop * 255).astype(np.uint8))
    return out


def make_backgrounds(photos, work):
    photos = list(photos)
    random.Random(1).shuffle(photos)
    with Pool(PROCESSES) as pool:
        backs = [crop for some in pool.imap(crops, photos, chunksize=8) for crop in some]
    if not backs:
        raise SystemExit("쓸 수 있는 사진이 없습니다. 짧은 변이 200px 이상인 사진이 필요합니다.")
    np.save(work / "back.npy", np.stack(backs))
    return len(backs)


BACK = None


def open_backgrounds(work):
    global BACK
    BACK = np.load(work / "back.npy", mmap_mode="r")
    cv2.setNumThreads(1)


def faces(seed):
    rng = np.random.default_rng(seed)
    images, points = [], []
    for _ in range(FACES_PER_JOB):
        back = BACK[rng.integers(len(BACK))].astype(np.float32) / 255
        if rng.random() < 0.5:
            back = back[:, ::-1]
        # 가끔은 민무늬 바탕에도 그린다.
        if not rng.random() < 0.8:
            back = np.full((160, 160), rng.uniform(0.05, 0.95), np.float32)
        image, marks = draw.make(rng, back, 160, iod=rng.uniform(34, 40))
        images.append((image * 255).astype(np.uint8))
        points.append(marks)
    return np.stack(images), np.stack(points)


def make_faces(count, work):
    jobs = -(-count // FACES_PER_JOB)
    with Pool(PROCESSES, open_backgrounds, (work,)) as pool:
        made = pool.map(faces, range(1000, 1000 + jobs))
    np.save(work / "faces.npy", np.concatenate([images for images, _ in made]))
    np.save(work / "points.npy", np.concatenate([points for _, points in made]))
    return jobs * FACES_PER_JOB
