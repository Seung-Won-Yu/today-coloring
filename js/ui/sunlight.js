// 유리로 칠한 그림을 어두운 방의 창에 끼우고 해를 비춘다. 창을 지난 빛이 바닥에 색 그림자로 떨어지고, 공기에 옅은 빛줄기가 선다.
// 방은 모형 없이 셈으로만 그린다: 화면의 한 점에서 눈길을 따라가 닿은 벽·창·바닥을 찾고, 거기서 해 쪽으로 되짚어 창의 어느 색을 지나왔는지 읽는다.
(function() {
  // 길이는 창의 폭을 1로 센다. 바닥은 y = 0, 벽은 z = 0, 방 안이 z 가 큰 쪽이고 유리는 벽 두께만큼 물러나 있다.
  const ROOM = { sill: 0.26, depth: 0.24, eye: 1.62, away: 3.6 };
  // 화면에 창을 거는 자리 (화면 크기에 견준 값)
  const FRAME = { width: 0.72, height: 0.5, top: 0.092 };
  const AZIMUTH = 50;
  const ALTITUDE = [27, 66];
  // 유리 뒤로 비치는 해의 자리. 진짜 해는 창보다 훨씬 높이 있지만, 어디를 끌지 보이도록 창 안에 둔다.
  const GLOW = { reach: 0.4, low: 0.2, high: 0.86 };
  // 한 번에 그리는 점의 수. 이보다 큰 화면은 이만큼만 그려 늘린다.
  const MOST_PIXELS = 1300000;
  const HAZE_SHARE = 0.25;
  const STILL = [1500, 2000];

  const VERTEX = `#version 300 es
in vec2 spot;
void main() { gl_Position = vec4(spot, 0., 1.); }`;

  const COMMON = `#version 300 es
precision highp float;
uniform sampler2D glass;
uniform vec2 size;      // 그릴 화면 (점)
uniform vec3 frame;     // 창 폭의 점 수, 창 가운데 x, 바닥선 y (위에서부터)
uniform vec4 room;      // 창턱 높이, 벽 두께, 눈높이, 눈까지의 거리
uniform float tall;     // 창의 높이
uniform float texels;   // 그림의 가로 픽셀
uniform vec3 sun;       // 해가 있는 쪽
uniform vec3 sunColor;
out vec4 color;

vec3 lookThrough(vec2 at) {
  vec3 wall = vec3((at.x - frame.y) / frame.x, (frame.z - at.y) / frame.x, 0.);
  return normalize(wall - vec3(0., room.z, room.w));
}
vec2 toPane(vec2 at) { return vec2(at.x + .5, 1. - (at.y - room.x) / tall); }
float inPane(vec2 at, float soft) {
  vec2 edge = vec2(.5, tall * .5) - abs(at - vec2(0., room.x + tall * .5));
  vec2 share = smoothstep(vec2(-soft), vec2(soft), edge);
  return share.x * share.y;
}
vec3 through(vec3 tint) { return pow(tint, vec3(1.5)); }
float grain(vec2 at) { return fract(52.9829189 * fract(dot(at, vec2(.06711056, .00583715)))); }`;

  // 공기에 서는 빛줄기. 눈길을 따라가며 창을 지난 빛을 모은다. 부드러운 빛이라 작게 그려 늘린다.
  const HAZE = `${COMMON}
const int STEPS = 44;
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec3 eye = vec3(0., room.z, room.w);
  vec3 look = lookThrough(at);
  float end = look.y < 0. ? min(-eye.y / look.y, -eye.z / look.z) : -eye.z / look.z;
  float begin = end * .35;
  float pace = (end - begin) / float(STEPS);
  vec3 sum = vec3(0.);
  for (int k = 0; k < STEPS; k++) {
    vec3 spot = eye + look * (begin + pace * (float(k) + grain(gl_FragCoord.xy)));
    float back = (spot.z + room.y) / -sun.z;
    vec2 pane = (spot + sun * back).xy;
    float lit = inPane(pane, .02 + back * .02) * inPane((spot + sun * (spot.z / -sun.z)).xy, .02 + back * .02);
    if (lit > 0.) sum += through(textureLod(glass, toPane(pane), 4. + back * .6).rgb) * lit * exp(-back * .42);
  }
  float toward = max(0., dot(look, sun));
  color = vec4(sqrt(min(vec3(1.), sum * pace * sunColor * (.15 + .72 * pow(toward, 2.5)))), 1.);
}`;

  const SCENE = `${COMMON}
uniform sampler2D haze;
uniform vec2 glow;      // 유리 뒤 해의 자리
uniform vec3 skyColor;
uniform float power;    // 켜지는 정도
const vec2 TAPS[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480), vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));

float hash(vec2 at) { return fract(sin(dot(at, vec2(41.3, 289.1))) * 45758.5453); }
float noise(vec2 at) {
  vec2 cell = floor(at), f = fract(at);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(cell), hash(cell + vec2(1., 0.)), f.x), mix(hash(cell + vec2(0., 1.)), hash(cell + 1.), f.x), f.y);
}
float cloud(vec2 at) { return noise(at) * .5 + noise(at * 2.1 + 7.) * .3 + noise(at * 4.7 + 3.) * .2; }

// 창의 색을 넓게 풀어 읽는다. radius 는 창 폭에 견준 값
vec3 spreadOf(vec2 pane, float radius) {
  float level = log2(radius * texels) - .6;
  vec3 sum = vec3(0.);
  for (int k = 0; k < 12; k++) sum += textureLod(glass, clamp(pane + TAPS[k] * radius, .04, .96), level).rgb;
  return through(sum / 12.);
}

// 이 자리에 드는 햇빛의 색. 창에서 멀수록 번진다.
vec3 sunAt(vec3 spot, bool isInside) {
  float back = (spot.z + room.y) / -sun.z;
  vec2 pane = (spot + sun * back).xy;
  float blur = .003 + back * .0095;
  float lit = inPane(pane, blur);
  if (isInside) lit *= inPane((spot + sun * (spot.z / -sun.z)).xy, blur);
  if (lit <= 0.) return vec3(0.);
  // 비스듬히 누운 면에서는 화면의 한 점이 그림의 여러 점을 덮는다.
  vec2 cover = fwidth(pane) * texels;
  float level = max(0., log2(max(blur * texels * .42, max(cover.x, cover.y))));
  vec3 sum = vec3(0.);
  for (int k = 0; k < 12; k++) sum += through(textureLod(glass, toPane(pane + TAPS[k] * blur), level).rgb);
  // 고르지 않은 유리가 빛을 모으고 흩는 물결
  float ripple = .72 + .56 * cloud(pane * vec2(7., 9.) + 11.);
  return sum / 12. * lit * ripple * sunColor;
}

// 유리 자체의 밝기: 하늘빛에, 뒤에 선 해의 눈부심을 더한다.
vec3 paneAt(vec2 at, float level) {
  vec2 pane = toPane(at);
  vec3 tint = through(textureLod(glass, pane, level).rgb);
  float far = length((at - glow) * vec2(1., .92));
  float shine = 5. * exp(-far * far * 190.) + 1.7 * exp(-far * far * 24.) + .8 * exp(-far * 3.);
  vec3 bloom = mix(vec3(1.), textureLod(glass, pane, 5.).rgb, .55);
  return tint * (skyColor * (.47 + .16 * at.y) + sunColor * shine) + bloom * sunColor * (.62 * exp(-far * far * 150.) + .16 * exp(-far * far * 18.));
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec3 eye = vec3(0., room.z, room.w);
  vec3 look = lookThrough(at);
  vec3 wall = eye + look * (-eye.z / look.z);
  vec3 mean = through(textureLod(glass, vec2(.5), 9.).rgb);
  // 바닥에 떨어진 빛의 가운데. 여기서 되튄 빛이 벽을 물들인다.
  float fall = (room.x + tall * .5) / sun.y;
  vec3 pool = vec3(-sun.x * fall, 0., -room.y - sun.z * fall);
  float strength = mix(sun.y, 1., .35);
  vec3 seen;
  vec2 nearPane = vec2(clamp(wall.x, -.46, .46), clamp(wall.y, room.x + .05, room.x + tall - .05));

  if (wall.y < 0.) {
    vec3 spot = eye + look * (-eye.y / look.y);
    // 돌바닥: 넓은 판과 가는 줄눈
    vec2 slab = vec2(spot.x + .29, spot.z + .06) / vec2(.58, .46);
    slab.x += step(1., mod(slab.y, 2.)) * .5;
    vec2 cell = floor(slab), side = min(fract(slab), 1. - fract(slab)) * vec2(.58, .46);
    vec2 wide = fwidth(spot.xz) * .8;
    float joint = min(smoothstep(.0012, .0032 + wide.x, side.x), smoothstep(.0012, .0032 + wide.y, side.y));
    float near = 1. / (1. + wide.y * 420.);
    float stone = (.5 + .1 * hash(cell)) * (.72 + .5 * cloud(spot.xz * vec2(5., 8.) + cell * 3.7)) * (1. + (noise(spot.xz * 170.) - .5) * .22 * near) * mix(.5, 1., joint);
    float back = (spot.z + room.y) / -sun.z;
    vec2 landed = (spot + sun * back).xy;
    // 떨어진 빛이 돌 속에서 퍼져 둘레까지 번진 색
    vec3 seep = spreadOf(toPane(landed), .16) * inPane(landed, .16 + back * .05) * sunColor;
    vec3 direct = (sunAt(spot, true) * 2.2 + seep * .34) * strength;
    float open = 1. / (1. + dot(spot - vec3(0., .6, 0.), spot - vec3(0., .6, 0.)) * 1.2);
    vec3 bounce = spreadOf(vec2(.5 + spot.x * .3, .7), .3);
    seen = stone * vec3(1., .97, .93) * (direct + bounce * skyColor * .3 * open + mean * sunColor * .05 + vec3(.02, .021, .026));
    // 매끈한 돌에 비친 창
    float bend = (noise(spot.xz * 46.) - .5) * .012;
    vec3 mirrored = vec3(look.x + bend, -look.y, look.z);
    float reach = (spot.z + room.y) / -mirrored.z;
    vec2 image = (spot + mirrored * reach).xy;
    float soft = .015 + reach * .06;
    float sheen = .05 + .7 * pow(1. - max(0., -look.y), 5.);
    seen += paneAt(image, clamp(log2(soft * texels) - .6, 0., 7.)) * inPane(image, soft) * sheen * mix(.35, 1., joint) * .8;
  } else {
    float deep = -(eye.z + room.y) / look.z;
    vec2 pane = (eye + look * deep).xy;
    vec2 edge = vec2(.5, tall * .5) - abs(wall.xy - vec2(0., room.x + tall * .5));
    if (min(edge.x, edge.y) > 0.) {
      vec2 inner = vec2(.5, tall * .5) - abs(pane - vec2(0., room.x + tall * .5));
      if (min(inner.x, inner.y) > -.00137) {
        seen = paneAt(pane, max(0., log2(texels / frame.x) - .7));
        // 유리를 문 창틀
        seen *= smoothstep(.006, .014, min(inner.x, inner.y));
      } else {
        // 벽 두께: 창턱과 양옆. 지나가는 빛이 여기에도 묻는다.
        bool isSide = inner.x < inner.y;
        float along = isSide ? (sign(look.x) * .5 - eye.x) / look.x : ((look.y < 0. ? room.x : room.x + tall) - eye.y) / look.y;
        vec3 spot = eye + look * along;
        float facing = isSide ? max(0., -sign(look.x) * sun.x) : look.y < 0. ? sun.y : 0.;
        vec2 beside = vec2(clamp(spot.x, -.42, .42), clamp(spot.y, room.x + .08, room.x + tall - .08));
        vec3 leak = spreadOf(toPane(beside), .12) * skyColor;
        seen = vec3(.62, .6, .57) * (sunAt(spot, false) * facing * 1.7 + leak * .34 * (1. - .5 * (spot.z + room.y) / room.y));
      }
    } else {
      // 회벽: 창 둘레로 번지는 빛, 바닥에서 되튄 빛
      float gap = length(max(-edge, 0.));
      vec3 halo = spreadOf(toPane(nearPane), .3) * (skyColor * .5 + sunColor * .8 * exp(-length(wall.xy - glow) * 1.3));
      vec3 toPool = pool - wall;
      float lift = max(0., toPool.z) / pow(dot(toPool, toPool) + .22, 1.35);
      vec3 near = spreadOf(vec2(.5 + (wall.x - pool.x) * .3, .7), .34);
      float plaster = .78 + .3 * cloud(wall.xy * vec2(3., 4.)) + .1 * noise(wall.xy * 34.) + .08 * noise(wall.xy * 90.);
      float base = smoothstep(.0, .012, abs(wall.y - .115) + .004);
      seen = vec3(.56, .54, .52) * plaster * mix(.5, 1., base) * (halo * (.2 * exp(-gap * 6.) + .07 * exp(-gap * 1.5)) + mix(near, mean, .35) * sunColor * strength * lift * .27 + mean * sunColor * .016 + vec3(.014, .015, .02));
    }
  }

  vec2 spread = 1.25 / vec2(textureSize(haze, 0));
  vec2 spot = gl_FragCoord.xy / size;
  vec3 air = vec3(0.);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec3 part = texture(haze, spot + vec2(x, y) * spread).rgb;
    air += part * part * float((2 - abs(x)) * (2 - abs(y))) / 16.;
  }
  vec2 corner = spot - .5;
  seen = (seen + air) * power * (1. - .5 * dot(corner, corner));
  seen = 1. - exp(-seen * 1.7);
  seen = mix(seen, seen * seen * (3. - 2. * seen), .45);
  vec3 shown = mix(seen * 12.92, 1.055 * pow(max(seen, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, seen));
  color = vec4(shown + (grain(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

  const mix = (from, to, share) => from.map((value, index) => value + (to[index] - value) * share);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const toAngle = Math.PI / 180;

  // 해의 자리 { x, y }: x 는 -1(왼쪽) ~ 1(오른쪽), y 는 0(낮음) ~ 1(높음)
  function aim({ x, y }) {
    const [azimuth, altitude] = [x * AZIMUTH * toAngle, (ALTITUDE[0] + (ALTITUDE[1] - ALTITUDE[0]) * y) * toAngle];
    return [Math.sin(azimuth) * Math.cos(altitude), Math.sin(altitude), -Math.cos(azimuth) * Math.cos(altitude)];
  }
  function findSun([x, y, z]) {
    const altitude = Math.atan2(y, Math.hypot(x, z)) / toAngle;
    return { x: clamp(Math.atan2(x, Math.max(1e-3, -z)) / toAngle / AZIMUTH, -1, 1), y: clamp((altitude - ALTITUDE[0]) / (ALTITUDE[1] - ALTITUDE[0]), 0, 1) };
  }

  // 창을 거는 자리: 창 폭의 길이, 가운데 x, 바닥선 y. top 은 위쪽 단추를 피해 비워 둘 높이 (화면 높이에 견준 값)
  function fitWindow(width, height, tall, top = 0) {
    const unit = Math.min(width * FRAME.width, height * FRAME.height / tall);
    return { unit, x: width / 2, floor: height * Math.max(FRAME.top, top) + (tall + ROOM.sill) * unit };
  }

  // 화면의 한 점을 끌면 해가 따라온다. 창 쪽을 잡으면 해를, 바닥을 잡으면 떨어진 빛을 손끝에 붙여 옮긴다.
  function grab({ width, height, tall, top, at, sun }) {
    const { unit, x: middle, floor } = fitWindow(width, height, tall, top);
    const toWall = ([x, y]) => [(x - middle) / unit, (floor - y) / unit];
    const toFloor = (point) => {
      const [x, y] = toWall(point);
      const share = ROOM.eye / (ROOM.eye - Math.min(y, -0.02));
      return [x * share, ROOM.away * (1 - share)];
    };
    if (toWall(at)[1] >= 0) {
      const [startX, startY] = toWall(at);
      return (point) => {
        const [x, y] = toWall(point);
        return { x: clamp(sun.x + (x - startX) / GLOW.reach, -1, 1), y: clamp(sun.y + (y - startY) / ((GLOW.high - GLOW.low) * tall), 0, 1) };
      };
    }
    const from = aim(sun);
    const [startX, startZ] = toFloor(at);
    const back = (startZ + ROOM.depth) / -from[2];
    const held = [startX + from[0] * back, from[1] * back];
    return (point) => {
      const [x, z] = toFloor(point);
      return findSun([held[0] - x, held[1], -ROOM.depth - z]);
    };
  }

  function createProgram(gl, fragment) {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.bindAttribLocation(program, 0, "spot");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(gl.getAttachedShaders(program)[1]) || "빛을 그리지 못했습니다");
    const places = new Map();
    return {
      use: () => gl.useProgram(program),
      set(name, ...values) {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
        gl[`uniform${values.length}f`](places.get(name), ...values);
      },
      setTexture(name, unit) { gl.uniform1i(gl.getUniformLocation(program, name), unit); }
    };
  }

  // picture 는 다 칠한 그림의 캔버스
  function createScene(canvas, picture) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("이 기기에서는 빛을 그리지 못합니다");
    const tall = picture.height / picture.width;
    let parts = null;
    const build = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR));
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE));
      parts = { haze: createProgram(gl, HAZE), scene: createProgram(gl, SCENE), hazeTexture: gl.getParameter(gl.TEXTURE_BINDING_2D), hazeTarget: gl.createFramebuffer(), hazeSize: "" };
    };
    build();

    // power 는 0(캄캄함) ~ 1
    function draw({ sun, power = 1, top }) {
      if (gl.isContextLost()) return;
      const { width, height } = canvas;
      const direction = aim(sun);
      const warmth = 1 - clamp(sun.y * 1.5, 0, 1) ** 0.8;
      const sunColor = mix([1.06, 1, 0.9], [1.24, 0.74, 0.4], warmth);
      const skyColor = mix([0.86, 0.95, 1.06], [0.78, 0.62, 0.72], warmth);
      const paint = (program, target, wide, high) => {
        const { unit, x, floor } = fitWindow(wide, high, tall, top);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, wide, high);
        program.use();
        program.setTexture("glass", 0);
        program.setTexture("haze", 1);
        program.set("size", wide, high);
        program.set("frame", unit, x, floor);
        program.set("room", ROOM.sill, ROOM.depth, ROOM.eye, ROOM.away);
        program.set("tall", tall);
        program.set("texels", picture.width);
        program.set("sun", ...direction);
        program.set("sunColor", ...sunColor);
        program.set("skyColor", ...skyColor);
        program.set("glow", sun.x * GLOW.reach, ROOM.sill + tall * (GLOW.low + (GLOW.high - GLOW.low) * sun.y));
        program.set("power", power);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const [wide, high] = [width, height].map((length) => Math.max(1, Math.round(length * HAZE_SHARE)));
      if (parts.hazeSize !== `${wide}x${high}`) {
        parts.hazeSize = `${wide}x${high}`;
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, parts.hazeTarget);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, parts.hazeTexture, 0);
      }
      // 그려 넣는 동안에는 그 그림을 읽는 자리에서 떼어 둔다.
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      paint(parts.haze, parts.hazeTarget, wide, high);
      gl.bindTexture(gl.TEXTURE_2D, parts.hazeTexture);
      paint(parts.scene, null, width, height);
    }

    return {
      tall,
      draw,
      rebuild: build,
      // 보이는 크기에 맞춰 그릴 점의 수를 정한다. share 는 느린 기기에서 줄이는 몫
      resize(width, height, share = 1) {
        const scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(MOST_PIXELS / (width * height))) * share;
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      },
      dispose() {
        const lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
    };
  }

  let supported = null;
  function isSupported() {
    if (supported === null) {
      const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
      supported = Boolean(gl);
      const lose = gl && gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
    }
    return supported;
  }

  // 유리 화풍이거나, 화풍을 고르지 않았고 절반 넘게 유리로 칠한 그림만 비춘다. 다른 재료는 빛이 지나지 않는다.
  function isGlass(fills, finish) {
    if (finish && finish.look) return finish.look === "glass";
    const used = fills.filter(({ m }) => m !== "erase" && m !== "blend");
    return used.filter(({ m }) => m === "glass").length > used.length / 2;
  }
  const canShine = (fills, finish) => isGlass(fills, finish) && isSupported();

  // 저장할 그림 한 장. 보고 있는 화면의 크기와 상관없이 늘 같은 크기로 그린다.
  function takePicture(picture, sun) {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = STILL;
    const scene = createScene(canvas, picture);
    scene.draw({ sun });
    const still = document.createElement("canvas");
    [still.width, still.height] = STILL;
    still.getContext("2d").drawImage(canvas, 0, 0);
    scene.dispose();
    return still;
  }

  window.Sunlight = { canShine, isGlass, createScene, takePicture, grab, aim, findSun };
})();
