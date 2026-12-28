"""작은 그림을 6px 칸마다 9방향 결의 세기(HOG)로 읽고 창을 훑는다. js/utils/face-finder.js 와 같은 계산이다."""
import cv2
import numpy as np

CELL, BINS, WIN = 6, 9, 12
PAD = 84                    # 창은 12×12칸(72px)이고 둘레를 한 칸씩 더 읽는다
SIDE, DROP = 2.6, 0.45      # 창의 크기와 가운데의 높이 (두 눈 사이의 거리 단위)
LENGTH = WIN * WIN * BINS
STEP = 1.16                 # 훑을 때 창을 키우는 비율


def cells(images):
    """images (N,h,w) float32 → (N, h/6, w/6, 9) 방향마다의 결"""
    n, h, w = images.shape
    gx, gy = np.zeros_like(images), np.zeros_like(images)
    gx[:, :, 1:-1] = images[:, :, 2:] - images[:, :, :-2]
    gy[:, 1:-1] = images[:, 2:] - images[:, :-2]
    power = np.sqrt(gx * gx + gy * gy)
    turn = (np.arctan2(gy, gx) / np.pi * BINS) % BINS    # 0~9, 부호 없는 방향
    low = np.floor(turn).astype(np.int32) % BINS
    part = turn - np.floor(turn)
    high = (low + 1) % BINS
    rows, columns = h // CELL, w // CELL
    out = np.zeros((n, rows, columns, BINS), np.float32)
    for b in range(BINS):
        value = np.where(low == b, power * (1 - part), 0) + np.where(high == b, power * part, 0)
        out[..., b] = value[:, :rows * CELL, :columns * CELL].reshape(n, rows, CELL, columns, CELL).sum((2, 4))
    return out


def norm(grain):
    """둘레 3×3칸의 세기로 나눠 밝기와 대비가 달라도 같게 읽는다."""
    energy = (grain * grain).sum(-1)
    padded = np.pad(energy, ((0, 0), (1, 1), (1, 1)), mode="edge")
    rows, columns = energy.shape[1:]
    around = sum(padded[:, i:i + rows, j:j + columns] for i in range(3) for j in range(3)) / 9
    return np.minimum(grain / np.sqrt(around + 0.02)[..., None], 0.6)


def feats(patches):
    """84px 조각들 → 창 안의 값 (N, 1296)"""
    inner = norm(cells(patches))[:, 1:1 + WIN, 1:1 + WIN]
    return inner.reshape(len(inner), -1)


# 자리는 닮은꼴 변환 (a, b, tx, ty) 로 적는다: x' = a·x − b·y + tx, y' = b·x + a·y + ty

def fit(points, mean):
    """mean 을 points 에 가장 잘 맞추는 변환"""
    mean_center, center = mean.mean(0), points.mean(-2, keepdims=True)
    m, p = mean - mean_center, points - center
    size = (m * m).sum()
    a = (p * m).sum((-1, -2)) / size
    b = (p[..., 1] * m[:, 0] - p[..., 0] * m[:, 1]).sum(-1) / size
    tx = center[..., 0, 0] - a * mean_center[0] + b * mean_center[1]
    ty = center[..., 0, 1] - b * mean_center[0] - a * mean_center[1]
    return np.stack([a, b, tx, ty], -1)


def place(pose, q):
    a, b, x, y = [pose[..., k, None] for k in range(4)]
    return np.stack([a * q[..., 0] - b * q[..., 1] + x, b * q[..., 0] + a * q[..., 1] + y], -1)


def unplace(pose, p):
    a, b, x, y = [pose[..., k, None] for k in range(4)]
    size = a * a + b * b
    u, v = p[..., 0] - x, p[..., 1] - y
    return np.stack([(a * u + b * v) / size, (a * v - b * u) / size], -1)


def cut(image, pose):
    """변환(단위 → 그림의 px)에 맞춰 84px 조각을 오려 낸다."""
    k = SIDE / 72
    a, b, x, y = pose
    matrix = np.array([[a * k, -b * k, 0], [b * k, a * k, 0]])
    center = np.array([x - b * DROP, y + a * DROP])
    matrix[:, 2] = center - matrix[:, :2] @ np.array([PAD / 2 - 0.5, PAD / 2 - 0.5])
    shrink = np.hypot(a, b) * k
    # 크게 줄여 읽을 때는 결이 깨지지 않게 먼저 흐린다.
    if shrink > 1.4:
        image = cv2.GaussianBlur(image, (0, 0), 0.42 * shrink)
    flags = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
    return cv2.warpAffine(image, matrix, (PAD, PAD), flags=flags, borderMode=cv2.BORDER_REPLICATE)


def warp(gray, angle, scale):
    """그림을 scale 배로 줄이고 angle 만큼 돌려 세운다. 돌려주는 행렬은 새 그림 → 원래 그림"""
    h, w = gray.shape
    c, s = np.cos(angle), np.sin(angle)
    width, height = [int(np.ceil(v * scale)) for v in (abs(w * c) + abs(h * s), abs(w * s) + abs(h * c))]
    turn = np.array([[c, -s], [s, c]]) / scale
    matrix = np.column_stack([turn, np.array([w / 2, h / 2]) - turn @ np.array([width / 2, height / 2])])
    flags = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
    return cv2.warpAffine(gray, matrix, (width, height), flags=flags, borderMode=cv2.BORDER_REPLICATE), matrix


def levels(gray, least=54, most=0.95):
    """창의 크기를 least px 부터 STEP 배씩 키울 때의 그림 배율들"""
    side, out = least, []
    while side <= min(gray.shape) * most * 1.25:
        out.append(72 / side)
        side *= STEP
    return out


def windows(gray, angle, line, threshold, scales=None):
    """직선 점수가 threshold 를 넘는 창의 (값, 변환, 점수)"""
    weights, bias, mean = line
    kernel = weights.reshape(WIN, WIN, BINS)
    found, poses, scores = [], [], []
    for scale in scales or levels(gray):
        soft = cv2.GaussianBlur(gray, (0, 0), 0.42 / scale) if scale < 0.72 else gray
        image, matrix = warp(soft, angle, scale)
        # 창 하나와 둘레 칸이 들어갈 만큼 가장자리를 늘린다.
        if min(image.shape) < CELL * 14:
            edge = (CELL * 14 - min(image.shape)) // 2 + 3
            image = cv2.copyMakeBorder(image, edge, edge, edge, edge, cv2.BORDER_REPLICATE)
            matrix = matrix.copy()
            matrix[:, 2] -= matrix[:, :2] @ np.array([edge, edge])
        grain = norm(cells(image[None]))[0]
        ny, nx = grain.shape[0] - WIN + 1, grain.shape[1] - WIN + 1
        if ny < 1 or nx < 1:
            continue
        score = sum(cv2.filter2D(grain[..., c], -1, kernel[..., c], anchor=(0, 0), borderType=cv2.BORDER_CONSTANT)
                    for c in range(BINS))[:ny, :nx] + bias - mean @ weights
        for y, x in zip(*np.where(score > threshold)):
            found.append(grain[y:y + WIN, x:x + WIN].reshape(-1))
            origin = matrix[:, :2] @ np.array([x * CELL + 36, y * CELL + 36.0]) + matrix[:, 2]
            unit = 72 / SIDE
            a, b = matrix[0, 0] * unit, matrix[1, 0] * unit
            poses.append([a, b, origin[0] + b * DROP, origin[1] - a * DROP])
            scores.append(score[y, x])
    return np.array(found, np.float32).reshape(-1, LENGTH), np.array(poses).reshape(-1, 4), np.array(scores)
