"""얼굴을 수식으로 그린다. 실제 사람의 사진은 쓰지 않는다.

단위는 두 눈 사이의 거리(1). 원점은 두 눈의 가운데이고 y 는 아래로 자란다.
난수를 뽑는 순서가 곧 그려지는 얼굴이므로, 줄을 옮기면 배울 거리가 달라진다.
"""
import cv2
import numpy as np

K = 50                                  # 단위 길이의 px
X0, Y0, GW, GH = -2.3, -2.6, 4.6, 5.8   # 그림판의 자리와 크기
W, H = round(GW * K), round(GH * K)
GX, GY = np.meshgrid((np.arange(W) + 0.5) / K + X0, (np.arange(H) + 0.5) / K + Y0)
GX, GY = GX.astype(np.float32), GY.astype(np.float32)
NAMES = ["eyeL_out", "eyeL_in", "eyeL_top", "eyeL_low", "eyeR_in", "eyeR_out", "eyeR_top", "eyeR_low",
         "browL_out", "browL_mid", "browL_in", "browR_in", "browR_mid", "browR_out",
         "nose_top", "nose_tip", "nose_L", "nose_R",
         "mouth_L", "mouth_R", "lip_up", "lip_in_up", "lip_in_low", "lip_low",
         "chin", "jawL", "jawR", "cheekL", "cheekR",
         "irisL", "irisR", "lip_upL", "lip_upR", "lip_lowL", "lip_lowR"]


def bell(cx, cy, sx, sy):
    return np.exp(-((GX - cx) / sx) ** 2 - ((GY - cy) / sy) ** 2)


def poly(points, soft=0.012):
    mask = np.zeros((H, W), np.uint8)
    pts = ((np.asarray(points, np.float64) - [X0, Y0]) * K * 16 - 8).round().astype(np.int32)
    cv2.fillPoly(mask, [pts], 255, cv2.LINE_AA, 4)
    out = mask.astype(np.float32) / 255
    return cv2.GaussianBlur(out, (0, 0), soft * K) if soft * K > 0.3 else out


def stroke(points, widths):
    points = np.asarray(points, np.float64)
    if np.ndim(widths) == 0:
        widths = [widths] * len(points)
    tangent = np.gradient(points, axis=0)
    normal = np.stack([-tangent[:, 1], tangent[:, 0]], 1) / (np.hypot(*tangent.T)[:, None] + 1e-6)
    half = np.asarray(widths)[:, None] / 2
    return poly(np.concatenate([points + normal * half, (points - normal * half)[::-1]]), 0.01)


def bezier(a, b, c, n=16):
    t = np.linspace(0, 1, n)[:, None]
    a, b, c = map(np.asarray, (a, b, c))
    return a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t ** 2


def noise(rng, sx, sy):
    raw = rng.standard_normal((H, W)).astype(np.float32)
    out = cv2.GaussianBlur(raw, (0, 0), sigmaX=max(0.3, sx * K), sigmaY=max(0.3, sy * K))
    return out / (out.std() + 1e-6)


def head(rng):
    u = rng.uniform
    chance = lambda p: rng.random() < p
    baby = chance(0.15)
    wide, chin = u(1.02, 1.3) * (1.06 if baby else 1), u(1.5, 1.72) if baby else u(1.62, 2.0)
    top = -u(1.35, 1.8) * (1.1 if baby else 1)
    jaw = u(0.62, 0.92)
    # 얼굴의 테두리: 위는 둥글고 아래는 턱으로 좁아진다.
    t = np.clip((GY - 0.25) / (chin - 0.25), -9, 1)
    up = np.sqrt(np.clip(1 - np.clip((0.25 - GY) / (0.25 - top), 0, 1) ** 2.4, 0, 1))
    narrow = 1 - (1 - jaw) * np.clip(t, 0, 1) ** 1.6
    low = np.sqrt(np.clip(1 - np.clip(t, 0, 1) ** u(2.2, 3.2), 0, 1)) * narrow
    side = wide * np.where(GY < 0.25, up, low) + 1e-4
    ratio = np.clip(np.abs(GX) / side, 0, 1)
    dome = np.sqrt(np.clip(1 - ratio ** 2.3, 0, 1))
    inside = cv2.GaussianBlur((np.abs(GX) < side).astype(np.float32) * ((GY > top) & (GY < chin)), (0, 0), 0.6)
    # z 는 앞으로 튀어나온 높이. 그늘과 고개 돌리기에 쓴다.
    z = 1.15 * dome * np.where(GY < 0.25, np.sqrt(np.clip(up, 0, 1)), np.clip(1 - np.clip(t, 0, 1) ** 4 * 0.35, 0, 1))
    eye_x, eye_y = 0.5, 0.0
    nose_y, nose_w = u(0.62, 0.84) * (0.88 if baby else 1), u(0.17, 0.28)
    mouth_y = nose_y + u(0.34, 0.5)
    smile = rng.choice([0, u(0, 0.12), u(0.1, 0.24)], p=[0.35, 0.25, 0.4])
    mouth_w = u(0.32, 0.44) + smile * 0.75
    gape = u(0.05, 0.34) if chance(0.42) else 0
    deep = u(0.7, 1.35)
    ridge = np.clip((GY + 0.05) / nose_y, 0, 1)
    z += deep * (0.3 * ridge * np.exp(-(GX / (0.1 + 0.08 * ridge)) ** 2) * (GY < nose_y + 0.02)
                 + 0.16 * bell(0, nose_y, 0.17, 0.14)
                 + 0.1 * bell(-nose_w * 0.82, nose_y + 0.05, 0.09, 0.09)
                 + 0.1 * bell(nose_w * 0.82, nose_y + 0.05, 0.09, 0.09))
    z -= deep * 0.13 * (bell(-eye_x, -0.03, 0.3, 0.17) + bell(eye_x, -0.03, 0.3, 0.17))
    brow_bone = deep * 0.06 * (bell(-0.5, -0.36, 0.4, 0.12) + bell(0.5, -0.36, 0.4, 0.12))
    z += brow_bone + (0.05 + smile * 0.4) * (bell(-0.68, nose_y, 0.3, 0.26) + bell(0.68, nose_y, 0.3, 0.26))
    z += (0.07 * bell(0, mouth_y, mouth_w, 0.16) - 0.05 * bell(0, mouth_y + 0.25, 0.3, 0.08)
          + 0.09 * bell(0, chin - 0.22, 0.3, 0.18))
    z = cv2.GaussianBlur(z.astype(np.float32), (0, 0), 1.4)

    skin = u(0.22, 0.9)
    tone = np.full((H, W), skin, np.float32)
    dark = u(0.03, 0.35) if chance(0.8) else u(0.35, 0.75)      # 머리와 눈썹의 밝기
    tone *= 1 + 0.03 * noise(rng, 0.2, 0.2)
    cheek = u(0, 0.12)
    tone *= 1 - cheek * (bell(-0.75, 0.55, 0.3, 0.25) + bell(0.75, 0.55, 0.3, 0.25))
    points = {}

    def put(mask, value):
        np.copyto(tone, tone * (1 - mask) + value * mask)

    # 눈
    size, open_ = u(0.21, 0.27) * (1.08 if baby else 1), u(0.05, 0.125) * (1.2 if baby else 1)
    shut = chance(0.16)
    squint = u(0, 0.7) if smile > 0.1 else 0      # 웃으면 눈이 가늘어진다
    open_ *= 1 - squint * 0.75
    slant, gaze, iris, iris_tone = u(-0.05, 0.03), u(-0.06, 0.06), u(0.095, 0.125), u(0.03, 0.3)
    lid = u(0.02, 0.055)
    for s, side_name in ((-1, "L"), (1, "R")):
        cx = s * eye_x
        a, b = np.array([cx - s * size, eye_y + 0.015]), np.array([cx + s * size, eye_y + slant])
        if shut:
            bend = u(0.02, 0.1) * (1 if chance(0.6) else -1)
            line = bezier(a, [cx, eye_y + bend * 2], b)
            put(stroke(line, lid * 1.1) * u(0.6, 1), dark * 0.4)
            hi = lo = line[8]
            points[f"iris{side_name}"] = line[8]
        else:
            over = bezier(a, [cx + s * 0.02, eye_y - open_ * 2.1], b)
            under = bezier(b, [cx, eye_y + open_ * 1.55], a)
            almond = poly(np.concatenate([over, under]))
            put(almond, min(0.95, skin * 0.35 + u(0.45, 0.62)))
            far = np.hypot(GX - cx - gaze, GY - eye_y + open_ * 0.2)
            put(np.clip((iris - far) * K, 0, 1) * almond, iris_tone)
            put(np.clip((iris * 0.45 - far) * K, 0, 1) * almond, 0.02)
            if chance(0.7):     # 눈동자에 비친 빛
                glint = np.hypot(GX - cx - gaze - 0.035, GY - eye_y + open_ * 0.2 + 0.035)
                put(np.clip((0.03 - glint) * K, 0, 1) * almond, 0.95)
            put(stroke(over, lid) * u(0.6, 1), dark * 0.35)
            put(stroke(under, 0.018) * u(0, 0.6), skin * 0.5)
            hi, lo = over[8], under[8]
            points[f"iris{side_name}"] = [cx + gaze, np.clip(eye_y - open_ * 0.2, hi[1], lo[1])]
        if chance(0.6):
            crease = bezier(a + [0, -0.05], [cx, eye_y - open_ * 2.1 - 0.12], b + [0, -0.05])
            put(stroke(crease, 0.02) * u(0.2, 0.7), skin * 0.5)
        put(bell(cx, eye_y + 0.17, 0.25, 0.05) * u(0, 0.35), skin * 0.6)
        for part, point in (("out", b), ("in", a), ("top", hi), ("low", lo)):
            points[f"eye{side_name}_{part}"] = point
    # 눈썹
    lift, arch, thick, strong = u(0.25, 0.42), u(0, 0.1), u(0.035, 0.12), u(0.25, 1)
    inner_x, frown = u(0.14, 0.26), u(-0.06, 0.05)
    for s, side_name in ((-1, "L"), (1, "R")):
        start, bend = [s * inner_x, -lift + 0.03 + frown], [s * 0.52, -lift - arch * 1.8]
        line = bezier(start, bend, [s * u(0.76, 0.86), -lift + 0.07])
        widths = thick * np.interp(np.linspace(0, 1, 16), [0, 0.3, 1], [0.8, 1, 0.3])
        put(stroke(line, widths) * strong, min(dark, skin * 0.7))
        for part, point in (("in", line[0]), ("mid", line[8]), ("out", line[-1])):
            points[f"brow{side_name}_{part}"] = point
    # 코
    for s in (-1, 1):
        put(bell(s * nose_w * 0.45, nose_y + 0.1, 0.055, 0.032) * u(0.3, 0.95), skin * 0.2)
        wing = bezier([s * nose_w * 0.9, nose_y - 0.06], [s * (nose_w + 0.04), nose_y + 0.06],
                      [s * nose_w * 0.75, nose_y + 0.12])
        put(stroke(wing, 0.03) * u(0, 0.6), skin * 0.45)
    points.update(nose_top=[0, 0.02], nose_tip=[0, nose_y], nose_L=[-nose_w, nose_y + 0.05], nose_R=[nose_w, nose_y + 0.05])
    # 입
    corner = mouth_y - smile * 0.55
    left, right = np.array([-mouth_w, corner]), np.array([mouth_w, corner])
    full = u(0.06, 0.13)
    shift = smile * 0.35
    inner_up = bezier(left, [0, mouth_y * 2 - corner + shift - gape * 0.25], right)
    inner_low = bezier(left, [0, mouth_y * 2 - corner + shift + gape * 1.8], right)
    bow = u(0, 0.03)
    peak, dip = inner_up[8][1] - full * 1.35, [0, inner_up[8][1] - full * 0.8 + bow]     # 윗입술의 두 봉우리와 골
    outer_up = np.concatenate([bezier(left, [-mouth_w * 0.35, peak], dip, 9),
                               bezier(dip, [mouth_w * 0.35, peak], right, 9)[1:]])
    outer_low = bezier(left, [0, inner_low[8][1] * 2 - corner + full * 2.6], right)
    lips = np.clip(poly(np.concatenate([outer_up, outer_low[::-1]])), 0, 1)
    put(lips * u(0.3, 1), skin * u(0.45, 0.95))
    if gape > 0.03:
        hole = poly(np.concatenate([inner_up, inner_low[::-1]]))
        put(hole, u(0.02, 0.12))
        if chance(0.8):
            teeth = hole * (GY < inner_up[8][1] + gape * u(0.4, 1.2) - (GX / mouth_w) ** 2 * smile * 0.4)
            put(cv2.GaussianBlur(teeth.astype(np.float32), (0, 0), 0.5), u(0.7, 0.95) * min(1, skin + 0.4))
            if chance(0.5):
                put(hole * (np.abs(((GX / 0.085) % 1) - 0.5) < 0.09) * 0.35, 0.3)
    else:
        put(stroke(inner_up, u(0.018, 0.045)) * u(0.5, 1), skin * 0.25)
    points.update(mouth_L=left, mouth_R=right, lip_up=outer_up[8], lip_in_up=inner_up[8], lip_in_low=inner_low[8],
                  lip_low=outer_low[8], lip_upL=outer_up[4], lip_upR=outer_up[12], lip_lowL=outer_low[4],
                  lip_lowR=outer_low[12])
    if smile > 0.05 or chance(0.3):
        for s in (-1, 1):
            fold = bezier([s * (nose_w + 0.05), nose_y], [s * (mouth_w + 0.1), nose_y + 0.12],
                          [s * (mouth_w + 0.12), mouth_y + 0.05])
            put(stroke(fold, 0.045) * u(0.1, 0.6), skin * 0.55)
    # 수염
    if not baby and chance(0.16):
        rise = 0.35 * (np.abs(GX) > mouth_w + 0.12) * (np.abs(GX) - mouth_w)
        area = np.clip((GY - (mouth_y - 0.28) + rise) * 5, 0, 1) * (1 - lips)
        put(np.clip(area * u(0.4, 1) * (0.85 + 0.15 * noise(rng, 0.02, 0.05)), 0, 1), min(dark * 1.2, skin * 0.6))
    points.update(chin=[0, chin - 0.03])
    row = lambda y: float(np.interp(y, GY[:, 0], side[:, 0]))
    for s, side_name in ((-1, "L"), (1, "R")):
        points[f"jaw{side_name}"] = [s * row(mouth_y), mouth_y]
        points[f"cheek{side_name}"] = [s * row(0.1), 0.1]
    return dict(tone=tone, z=z, inside=inside, top=top, chin=chin, wide=wide, skin=skin, dark=dark, points=points,
                baby=baby)


def dress(rng, face, shade):
    """머리카락, 귀, 목, 안경을 더한다. 돌려주는 것은 (밝기, 덮인 자리)"""
    u = rng.uniform
    chance = lambda p: rng.random() < p
    top, wide, chin, skin, dark = (face[k] for k in ("top", "wide", "chin", "skin", "dark"))
    tone, cover = np.full((H, W), 0.5, np.float32), np.zeros((H, W), np.float32)

    def lay(mask, value):
        nonlocal tone, cover
        mask = np.clip(mask, 0, 1)
        tone = tone * (1 - mask) + value * mask
        cover = np.maximum(cover, mask)
    strands = 1 + u(0.05, 0.3) * (noise(rng, 0.02, 0.35) if chance(0.65) else noise(rng, 0.045, 0.045))
    long_ = chance(0.45)
    puff = u(0.2, 0.8) if chance(0.28) else 0      # 부풀린 머리
    cap_x = GX / (wide * (u(1.05, 1.3) + puff))
    cap = np.hypot(cap_x, (GY - 0.1 - puff * 0.3) / (abs(top) + 0.1 + u(0.1, 0.45) + puff * 0.5))
    back = np.clip((1 - cap) * 12, 0, 1) * (GY < u(0.3, 0.9) + puff * 2)
    if long_:
        spread = wide * u(1.1, 1.55)
        back = np.maximum(back, np.clip((spread - np.abs(GX)) * 10, 0, 1) * (GY > -0.4) * (GY < u(1.4, 3.2)))
    bald = face["baby"] and chance(0.6) or chance(0.05)
    if not bald:
        lay(cv2.GaussianBlur(back.astype(np.float32), (0, 0), 1), np.clip(dark * strands, 0, 1))
    neck = u(0.55, 0.85)
    lay(np.clip((neck - np.abs(GX)) * 12, 0, 1) * (GY > chin - 0.6), skin * shade.mean() * u(0.5, 0.95))
    cloth = u(0.02, 0.95)
    if chance(0.8):
        collar = chin + u(0.35, 0.7) - 0.25 * np.exp(-(GX / 0.5) ** 2) + 0.12 * np.abs(GX)
        lay(np.clip((GY - collar) * 12, 0, 1), cloth * (1 + 0.1 * noise(rng, 0.1, 0.1)))
    if not (long_ and chance(0.8)):
        for s in (-1, 1):
            ear = np.hypot((GX - s * (wide + 0.04)) / 0.17, (GY - 0.25) / 0.33)
            lay(np.clip((1 - ear) * 8, 0, 1), skin * u(0.5, 0.95))
    lay(face["inside"], np.clip(face["tone"] * shade, 0, 1))
    if not bald:
        # 이마를 덮는 머리의 선
        line = u(0.55, 1.15) if chance(0.7) else u(0.38, 0.6)
        part = u(-0.8, 0.8)
        edge = (-line - u(-0.1, 0.35) * np.exp(-((GX - part) / 0.6) ** 2)
                + u(0.25, 0.95) * (np.abs(GX) / wide) ** u(2, 5) + 0.05 * noise(rng, 0.06, 2.0))
        fringe = np.clip((edge - GY) * 14, 0, 1) * (cap < 1.02)
        lay(cv2.GaussianBlur(fringe.astype(np.float32), (0, 0), 0.7), np.clip(dark * strands, 0, 1))
    if chance(0.1):     # 모자
        brim, tint = -u(0.45, 0.9), u(0.05, 0.9)
        crown = np.clip((brim - GY + 0.12 * (GX / wide) ** 2) * 14, 0, 1)
        lay(crown * (np.abs(GX) < wide * u(1.05, 1.9)) * (GY > top - 0.8),
            tint * (1 + 0.1 * noise(rng, 0.05, 0.05)))
    if chance(0.2):     # 안경
        rw, rh, round_ = u(0.3, 0.42), u(0.2, 0.36), u(2, 5)
        tint = u(0.02, 0.5) if chance(0.85) else u(0.6, 0.95)
        line = u(0.02, 0.075)
        drop = u(-0.02, 0.09)
        sun = chance(0.2)
        for s in (-1, 1):
            far = (np.abs((GX - s * 0.5) / rw) ** round_ + np.abs((GY - drop) / rh) ** round_) ** (1 / round_)
            if sun:
                lay(np.clip((1 - far) * 12, 0, 1) * u(0.75, 1), u(0.03, 0.25))
            lay(np.clip((line / 2 / rh - np.abs(far - 1)) * rh * K, 0, 1), tint)
            lay(stroke([[s * (0.5 + rw), drop - 0.05], [s * wide, drop - 0.07]], line) * 0.9, tint)
        lay(stroke(bezier([-0.5 + rw, drop - 0.04], [0, drop - 0.12], [0.5 - rw, drop - 0.04]), line), tint)
    return np.clip(tone, 0, 1), cover


def shade_of(rng, z):
    u = rng.uniform
    dx, dy = cv2.Sobel(z, cv2.CV_32F, 1, 0, scale=K / 8), cv2.Sobel(z, cv2.CV_32F, 0, 1, scale=K / 8)
    length = np.sqrt(dx * dx + dy * dy + 1)
    light = np.array([rng.normal(0, 0.75), -u(-0.1, 1.2), u(0.4, 1.5)])
    light /= np.linalg.norm(light)
    # 아래에서 쓰는 ambient 는 그늘이 가장 짙어도 남는 밝기다.
    facing = np.clip((-dx * light[0] - dy * light[1] + light[2]) / length, 0, 1)
    ambient = u(0.3, 0.92)
    hollow = np.clip(cv2.GaussianBlur(z, (0, 0), 0.14 * K) - z, 0, 0.3)
    out = (ambient + (1 - ambient) * facing * 1.25) * (1 - hollow * u(0.3, 1.8))
    if rng.random() < 0.14:     # 한쪽에 드리운 그림자
        turn = u(0, np.pi * 2)
        depth = u(0.2, 0.55)
        across = GX * np.cos(turn) + (GY - 0.5) * np.sin(turn)
        out *= 1 - depth / (1 + np.exp((across - u(-0.5, 0.5)) * u(4, 20)))
    return out.astype(np.float32)


def turn_head(image, cover, z, points, yaw, pitch):
    """좌우(yaw)와 위아래(pitch)로 돌린 모습. 멀어지는 쪽은 좁아지고 가까운 쪽은 넓어진다."""
    names = list(points)
    pts = np.array([points[k] for k in names], np.float32)

    def remap(grid, mx, my):
        return cv2.remap(grid, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR,
                         borderMode=cv2.BORDER_REPLICATE)

    def at(grid, p):
        return remap(grid, ((p[:, 0] - X0) * K - 0.5)[None], ((p[:, 1] - Y0) * K - 0.5)[None])[0]

    depth = cv2.GaussianBlur(z, (0, 0), 1.2)
    xs = GX[0]
    moved = np.maximum.accumulate(GX * np.cos(yaw) + (depth - 0.55) * np.sin(yaw), axis=1) + np.arange(W) * 1e-5
    source = np.stack([np.interp(xs, moved[r], xs) for r in range(H)]).astype(np.float32)
    mx, my = (source - X0) * K - 0.5, (GY - Y0) * K - 0.5
    pts2 = np.stack([pts[:, 0] * np.cos(yaw) + (at(depth, pts) - 0.55) * np.sin(yaw), pts[:, 1]], 1)
    image, cover, depth = (remap(m, mx, my) for m in (image, cover, depth))
    ys = GY[:, 0]
    moved = np.maximum.accumulate(GY * np.cos(pitch) + (depth - 0.55) * np.sin(pitch), axis=0) + np.arange(H)[:, None] * 1e-5
    source = np.stack([np.interp(ys, moved[:, c], ys) for c in range(W)], 1).astype(np.float32)
    pts3 = np.stack([pts2[:, 0], pts2[:, 1] * np.cos(pitch) + (at(depth, pts2) - 0.55) * np.sin(pitch)], 1)
    image, cover = (remap(m, (GX - X0) * K - 0.5, (source - Y0) * K - 0.5) for m in (image, cover))
    return image, cover, dict(zip(names, pts3))


def make(rng, back, out=160, iod=None):
    """얼굴 한 장. back 은 뒤에 깔 그림(밝기 0~1, out×out). 돌려주는 것은 (그림, 점들 35×2)"""
    u = rng.uniform
    face = head(rng)
    shade = shade_of(rng, face["z"])
    tone, cover = dress(rng, face, shade)
    yaw = np.clip(rng.normal(0, 0.27), -0.75, 0.75) if rng.random() < 0.8 else u(-1.05, 1.05)
    pitch = np.clip(rng.normal(0, 0.16), -0.42, 0.42)
    tone, cover, points = turn_head(tone, cover, face["z"], face["points"], yaw, pitch)
    iod = iod or out / 4.6
    roll = rng.normal(0, 0.1)
    c, s = np.cos(roll) * iod, np.sin(roll) * iod
    center = np.array([out / 2, out / 2 - 0.45 * iod])
    M = np.array([[c / K, -s / K, 0], [s / K, c / K, 0]])
    M[:, 2] = center - M[:, :2] @ np.array([-X0 * K, -Y0 * K])
    # 줄이면서 결이 깨지지 않게 먼저 흐린다.
    sigma = max(0, 0.45 * (K / iod - 1))
    if sigma > 0.3:
        tone, cover = cv2.GaussianBlur(tone, (0, 0), sigma), cv2.GaussianBlur(cover, (0, 0), sigma)
    tone = cv2.warpAffine(tone, M, (out, out), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    cover = cv2.warpAffine(cover, M, (out, out), flags=cv2.INTER_LINEAR, borderValue=0)
    image = back * (1 - cover) + tone * cover
    pts = np.array([points[k] for k in NAMES]) @ np.array([[c, s], [-s, c]]) + center
    if rng.random() < 0.1:
        # 손이나 물건에 조금 가린 얼굴
        a = u(0, np.pi * 2)
        gx, gy = np.meshgrid(np.arange(out), np.arange(out))
        edge = np.clip(((gx - out / 2) * np.cos(a) + (gy - out / 2) * np.sin(a) - u(0.75, 1.3) * iod) / 2, 0, 1)
        image = image * (1 - edge) + np.roll(back, out // 3, 0) * edge
    if rng.random() < 0.1:
        # 볼이나 턱에 댄 손
        a, r = u(0.1, np.pi - 0.1), u(0.35, 0.7) * iod
        gx, gy = np.meshgrid(np.arange(out), np.arange(out))
        far = u(1.15, 1.6) * iod
        dx = gx - out / 2 - np.cos(a) * far
        blob = np.clip((r - np.hypot(dx, (gy - out / 2 - np.sin(a) * far) * u(0.6, 1))) / 1.5, 0, 1)
        skin = face["skin"] * u(0.7, 1.1)
        image = image * (1 - blob) + blob * skin * (1 - 0.25 * (np.sin(gx * u(0.2, 0.5)) > 0.8))
    if rng.random() < 0.14:
        # 사진 밖으로 잘린 얼굴: 끝의 색이 그대로 이어진다
        side, keep = rng.integers(4), round(out / 2 + u(0.45, 1.15) * iod)
        image = np.rot90(image, side).copy()
        image[:, keep:] = image[:, keep - 1:keep]
        image = np.rot90(image, -side).copy()
    image = np.clip(image, 0, 1) ** u(0.6, 1.5) * u(0.6, 1) + u(0, 0.12)
    chance_blur = rng.random() < 0.85
    if rng.random() < 0.6:
        image = cv2.GaussianBlur(image, (0, 0), u(0.3, 1.4) if chance_blur else u(1.4, 2.6))
    image = image + rng.standard_normal(image.shape) * u(0, 0.025)
    return np.clip(image, 0, 1).astype(np.float32), pts.astype(np.float32)

