# 개발 안내

빌드 과정과 설치할 패키지가 없습니다. 화면과 그림을 고치는 기준은 [design.md](design.md)에 있습니다.

## 준비물

새 컴퓨터에서는 저장소만 받으면 됩니다. 비밀 키나 환경 변수, 따로 받을 자료는 없습니다.

| 할 일 | 필요한 것 |
| --- | --- |
| 앱 열기 | 정적 서버(Python 3이면 충분)와 요즘 브라우저 |
| 시험, 버전 맞추기, 선 도안 만들기 | Node 20 이상 |
| 노을과 밤의 빛, 밑그림의 그림자, 도안의 여덟 색 뽑기 | Python 3.9 이상, `pillow`, `numpy` |
| 글꼴 다시 만들기 | Python 3.9 이상, `fonttools`, `brotli`, [Pretendard 1.3.9 가변 글꼴](https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/woff2/PretendardVariable.woff2) |
| 배포 | 저장소 주인 계정으로 로그인한 git |

## 실행과 시험

정적 서버로 열고, 시험은 Node로 돌립니다.

```bash
python3 -m http.server 8002
```

Python의 간단한 서버는 처음에 몰리는 요청을 드물게 끊습니다. 첫 화면이 비어 있으면 새로 고칩니다. 공개 사이트에서는 본 적이 없습니다.

```bash
node --test
```

js·css·html·아이콘을 고친 뒤에는 버전을 맞춥니다. 그래야 쓰던 사람에게 옛 파일이 남지 않으며, 빠뜨리면 시험이 실패합니다.

```bash
node scripts/stamp.mjs
```

`main`에 push하면 시험이 돌고 GitHub Pages에 바로 배포됩니다. 시험이 실패해도 배포는 막히지 않으니 push 전에 돌립니다.

## 코드 구조

React를 빌드 없이 쓰는 정적 앱입니다.

```text
index.html · js/app.js   화면 이동과 창
single.html              예전 주소로 들어온 사람을 첫 화면으로 보내는 쪽지
js/
  state/      칠하던 그림, 고른 도구와 재료, 내 작품, 내 도안, 이미지·영상 저장
  screens/    그림 벽, 끝없는 도안, 색칠, 완성, 빛에 비추기, 내 작품
  ui/         손짓과 붓, 도구 막대, 색 고르기, 도안 그리기, 끝없는 도안 벽, 화풍과 시간 고르기, 과정 다시 보기와 예시, 빛, 빛에 비추기(sunlight),
              확대·이동, 확대했을 때의 또렷한 선(sharp-lines), 창
  utils/      도안 읽기(paint-page), 칠하기(paint), 붓질(stroke), 문질러 쌓기(rub), 재료(materials, ink, texture), 물드는 선(line-color),
              유화 붓자국과 수채 번짐, 유리의 빛(painterly), 화풍 바꾸기(finish), 노을과 밤과 밑그림의 그림자(relight), 대칭(symmetry),
              정해 둔 색(color-guide), 아침·저녁·밤의 색 묶음(moods), 끝없는 도안(endless), 소리, 저장, 파일로 옮기기(backup),
              첫 화면 뒤에 받을 파일 불러오기(late), 내 도안(own-art. 예전에 사진으로 만든 도안도 엶),
              그림이 이어지는 화면 전환(carry)
  data/       도안, 색 조합, 도안마다의 여덟 색(art-colors), 그림이 오기 전에 비칠 색(cover-tones)
css/
  foundation/ 색·글자·그림자 기준과 공통 부품
  components/ 도안 캔버스, 창
  screens/    화면별 배치
assets/       도안, 표지, 첫 화면 그림, 도안별로 정해 둔 색(guides), 노을과 밤의 빛(lights), 밑그림에 까는 그림자(shades), 글꼴(fonts), 아이콘
scripts/      버전 맞추기, 도안·표지·글꼴 만들기
  lineart/    선 도안을 그리는 코드와 유리 도안 목록. 장면은 scenes/, 윤곽을 유리 조각으로 가르는 코드는 cut/ 에 있음
tests/        칠하기, 붓질, 정해 둔 색, 끝없는 도안, 내 도안, 유리 조각으로 가르기, 저장, 옮기기, 빛과 그림자, 빛에 비추기, 확대, 화면 이동과 전환, 파일 점검
sw.js         오프라인 저장
```

## 불러오는 순서

첫 화면이 빨리 뜨도록 `index.html`은 파일을 세 번에 나눠 받습니다.

1. 첫 화면의 틀, 오늘의 그림의 선, 첫 화면에 보이는 글자만 담은 글꼴(`today-sans-first`), 그림 벽에 필요한 스크립트. 오늘의 그림은 날짜로 정해지므로 `index.html`의 짧은 쪽지가 스크립트를 기다리지 않고 받기 시작합니다. 그림 번호는 `stamp.mjs`가 채웁니다.
2. `<template id="next-files">`: 칠하기, 완성, 내 작품, 나머지 글자의 글꼴(`today-sans-rest`). 첫 화면에 보이는 그림이 다 온 뒤 `js/utils/late.js`가 적힌 순서대로 받습니다. 그 전에 그림을 누르면 다 오는 대로 열립니다.
3. `<template id="late-files">`: 끝없는 도안을 그리는 파일. 그 화면을 열 때만 받습니다.

새 스크립트는 처음 쓰이는 때에 맞는 목록에 넣습니다. 벽의 그림은 화면에 가까워질 때 받습니다.

### 속도

첫 방문을 휴대폰 조건(내려받기 1.6Mbps, 왕복 150ms, CPU 4배 느리게, 390×844)과 PC 조건(10Mbps, 40ms, 1440×900)에서 잽니다. 아래는 2026-12-29에 고치기 전과 후를 같은 컴퓨터의 HTTP/2 서버에서 번갈아 재서 중간값을 적은 것입니다(휴대폰 7번, PC 5번).

| | 휴대폰 전 | 휴대폰 후 | PC 전 | PC 후 |
| --- | --- | --- | --- | --- |
| 오늘의 그림의 선이 보임 | 2.54초 | 1.65초 | 0.62초 | 0.51초 |
| 칠한 그림이 와서 칠해지기 시작 | 3.54초 | 2.62초 | 0.80초 | 0.64초 |
| 화면 밀림(CLS) | 0 | 0 | 0 | 0 |

해 보고 되돌린 것도 적어 둡니다. 다시 시도하기 전에 봅니다.

- 칠한 그림(110KB 안팎)까지 미리 받기: 그림은 빨라지지만 스크립트와 글꼴이 밀려 단추와 글씨가 늦습니다.
- 글꼴을 `preload`로 당기기: 그림이 그만큼 밀려 나아지지 않습니다.
- 선을 CSS보다 먼저 부르기: 실제 공개 서버에서는 첫 표시가 늦어지는 때가 있어 CSS 뒤에 둡니다.

## 도안 더하기

검은 선으로 닫힌 흰 자리가 칠할 칸이 됩니다. 도안은 다섯 종류입니다.

**펜화 대작** (6장): 이미지 생성 AI(ChatGPT)로 그린 흑백 선화에서 선을 딴 것입니다. 3:4로 세운 흰 바탕, 회색 음영 없는 검은 선, 닫힌 칸으로 그려 달라고 한 그림이 잘 옮겨집니다. 원래 그림(png)은 저장소에 넣지 않습니다. `scripts/lineart/pens.mjs`에 제목과 분류를 한 줄 더하고 아래를 돌리면 끊긴 선을 잇고 티끌을 지운 SVG가 만들어집니다.

```bash
node scripts/lineart/pen.mjs 그림.png pen-07
```

배경과 물체가 한 칸으로 이어진 곳은 그 줄의 `mend`에 선이 끊긴 두 점(896×1200 기준)을 적어 잇습니다. 색은 칸마다 눈으로 보고 정해 `assets/guides/`에 `[색, 이름, 칸 안의 점들]`로 적은 것이 원본입니다. 저절로 만들어지지 않습니다. 목록은 `node scripts/lineart/build.mjs`로, 표지는 `scripts/guides.html`로 만듭니다. 공개한 뒤 선을 다시 따면 칸이 달라져 저장된 그림과 어긋납니다.

**장면 도안** (70장): `scripts/lineart/scenes/`에 있습니다. 상자, 바닥, 기둥 같은 입체를 놓으면 가려지는 선을 지우고 칸을 나눠 줍니다(`stage.mjs`, `engrave.mjs`). 어두운 틈은 검게 메우고, 너무 작은 칸은 이웃과 합칩니다. 장면 함수를 더하고 정적 서버에서 `scripts/guides.html`을 열면 SVG, 정해 둔 색, 표지가 만들어집니다.

장면에 노을과 밤을 넣으려면 `scripts/lineart/scenes/lights.mjs`에 해의 방향과 켜질 등을 적고 아래를 돌립니다. Python의 `pillow`와 `numpy`가 필요합니다.

```bash
python3 scripts/lights.py quiet-08
```

밑그림에 까는 회색 그림자는 장면의 입체에서 저절로 만들어집니다. 장면을 더한 뒤 `node scripts/lineart/build.mjs`와 아래를 돌립니다. 번호를 빼면 모두 다시 만들고, 그때는 `js/utils/relight.js`의 `VERSION`을 올립니다. 온통 빛나는 면이라 그림자가 없는 장면은 `scripts/lineart/scenes/index.mjs`의 `SHADELESS`에 적습니다.

```bash
python3 scripts/shades.py quiet-08
```

**첫 화면에 크게 거는 그림**: 장면을 옆으로 넓게 다시 찍은 것입니다. `scripts/lineart/scenes/wide.mjs`에 도안 번호와 칠할 재료를 더하고 `scripts/guides.html`을 열면 `assets/images/front/`에 선과 다 칠한 그림이 만들어집니다. 이미 있는 그림을 다시 만들면 `js/screens/front.js`의 `FRONT_VERSION`을 올립니다.

**무늬, 포스터, 표본, 창문 같은 선 도안** (벽에 79장): `scripts/lineart/`의 그리는 코드에 한 장을 더하고 아래를 돌리면 SVG와 목록이 함께 만들어집니다. 그다음 정적 서버에서 `scripts/guides.html`을 열어 정해 둔 색과 표지를 만듭니다. 공개한 도안의 모양을 바꿀 때는 옛 그림을 `assets/images/lineart/old/`에 옮기고 `redrawn: true`를 줍니다. 그래야 그 도안을 칠하던 사람의 그림이 그대로 열립니다.

```bash
node scripts/lineart/build.mjs
```

**윤곽을 가른 유리 도안** (벽에 13장): 이미 있는 선 도안의 윤곽을 유리 조각으로 가른 것입니다. `scripts/lineart/glass.mjs`에 바탕이 될 도안을 한 줄 더하고 `scripts/guides.html`을 열면 새 그림만 만들어집니다.

**끝없는 도안의 종류**: `js/utils/endless.mjs`의 `KINDS`에 이름과 그리는 함수를 더합니다. 고른 무늬는 그 자리에서 그림으로 저장되므로, 그리는 코드를 고쳐도 이미 칠하던 도안은 바뀌지 않습니다.

모두 마지막에 `node scripts/stamp.mjs`를 돌립니다.

공개한 도안을 벽에서 내릴 때는 지우지 않고 `items.mjs`나 `glass.mjs`의 `SHELVED`에 번호를 적습니다. 칠하던 사람은 "내 작품"에서 계속 칠합니다.

그림 벽은 오늘의 그림과 닮은 색에서 시작해 내려갈수록 색이 차례로 바뀌며, 같은 분류가 몰리지 않게 섞습니다. 앞쪽 큰 자리 여섯 곳에는 펜화 대작을 겁니다(`js/screens/home.js`의 `mixArtworks`). 분류 하나를 골랐을 때의 차례는 `scripts/lineart/build.mjs`의 `BOOKS`에서 정합니다. 표지를 칠하는 재료는 `scripts/lineart/covers.mjs`에 있습니다. 난이도는 칸 수로 나눕니다(60칸까지 쉬움, 200칸까지 보통, 그보다 많으면 촘촘함). 표지를 새로 만들면 `js/ui/canvas-art.js`의 `COVERS_VERSION`을, 정해 둔 색을 새로 만들면 `js/utils/color-guide.js`의 `GUIDES_VERSION`을 올립니다. 표지를 새로 만든 뒤에는 아래 둘로 그림이 오기 전에 비칠 색과 도안마다의 여덟 색을 다시 뽑습니다. Python의 `pillow`가 필요합니다.

```bash
python3 scripts/cover_tones.py
```

```bash
python3 scripts/art_colors.py
```

## 저장

기록은 브라우저 안에만 저장하고 서버로 보내지 않습니다.

| 키 | 내용 |
| --- | --- |
| `sori_progress_v1` | 도안마다 칠한 칸과 붓질, 색·재료, 되돌리기 횟수, 진행률, 그림자를 깔았는지(`shade`. 없으면 깔지 않은 그림) |
| `sori_gallery_v1` | 보관한 작품과 고른 화풍, 시간, 그림자. 개수 제한이 없고, 자리가 모자라면 오래된 작품의 미리보기부터 줄임 |
| `sori_settings_v1` | 고른 도구·재료·굵기·색, 새 그림에 그림자를 깔지, 소리, 번지는 움직임 |
| `sori_thumb_v1_<도안>` | 목록에 보이는 칠하던 그림. 지워져도 다시 만들어짐 |
| `sori_own_art_v1` (IndexedDB) | 골라 칠한 끝없는 도안의 선, 이름, 정해 둔 색. 예전에 사진으로 만든 도안과 작게 줄인 사진도 그대로 둠 |

예전 형식의 기록도 그대로 읽습니다. 칠한 칸마다 그때의 칠하는 방식(`v`)이 적혀 있어, 방식을 고쳐도 예전 그림은 예전 모습으로 열립니다.

| `v` | 더해진 것 |
| --- | --- |
| 3 | 칸 안의 명암 |
| 4 | 수채의 번짐 |
| 5 | 물드는 선. 그림의 맨 처음 기록이 5 이상일 때만 물듦 |
| 6 | 문지르는 만큼 쌓이는 붓질. 쌓이지 않는 지우개와 블렌딩의 붓질은 지금도 5로 적음 |
| 7 | 색연필과 크레용이 다른 재료 위에서도 문지른 만큼만 짙어짐. 지금 적는 번호 |

앱을 React Native WebView 안에서 열면 이미지를 저장할 때 그림을 담은 `COLORING_SAVE_IMAGE` 메시지를 그 앱으로 보내 저장을 맡깁니다.

## 기기에 남는 것 비우기

쿠키는 쓰지 않습니다. 기기에는 위의 기록과, 오프라인에서 열기 위한 파일 저장분만 남습니다.

- 앱 파일은 `stamp.mjs`가 매긴 버전이 바뀔 때마다 옛것이 지워집니다.
- 그림 파일은 앱이 바뀌어도 남겨 다시 받지 않습니다. 모두 비우려면 `sw.js`에서 `ART_CACHE` 이름 끝의 번호를 올립니다.
- 예전 버전이 남긴 쓰지 않는 저장 항목은 앱을 열 때 지웁니다(`js/utils/storage.js`의 `LEFTOVER_PREFIXES`). 칠한 기록과 작품은 건드리지 않습니다.
