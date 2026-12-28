# 오늘의 색칠

도안을 고르고 빈칸을 눌러 색을 채우는 웹 앱입니다. 도안 40장, 이어 칠하기, 갤러리, 이미지 저장을 제공하고, 다른 앱 안에 넣어 한 장만 칠하고 돌아가는 알람·케어 모드가 있습니다. 빌드 없이 파일 그대로 배포됩니다.

**[앱 열기](https://seung-won-yu.github.io/today-coloring/)** · **[테스트 허브](https://seung-won-yu.github.io/today-coloring/test-hub.html)**

## 모드

| 모드 | 주소 | 하는 일 |
| --- | --- | --- |
| 표준 | `index.html` | 도안을 골라 여러 장을 이어서 칠하고 갤러리에 보관 |
| 알람 | `single.html?mode=alarm` | 정해진 한 장을 칠한 뒤 부른 앱으로 돌아감 |
| 케어 | `single.html?mode=care` | 쉬운 도안 한 장을 칠한 뒤 부른 앱으로 돌아감 |

## 할 수 있는 것

- 빈칸을 누르면 한 번에 채워집니다. 두 손가락이나 마우스 휠로 확대하고, **남은 칸**을 누르면 덜 칠한 자리를 찾아 줍니다.
- 칠하는 대로 저장됩니다. 창을 닫아도 첫 화면과 목록 맨 위에서 이어 칠할 수 있습니다.
- 완성한 그림은 갤러리에 보관하거나(최근 40점, 도안마다 한 점) 이미지로 저장합니다.
- 글씨 크기 세 단계와 화면 색감(기본·차분·고대비)을 고를 수 있습니다.
- 한 번 연 도안은 인터넷이 끊겨도 칠할 수 있고, 홈 화면에 앱으로 설치할 수 있습니다.

## 실행과 시험

```bash
python3 -m http.server 8002
```

`http://localhost:8002/` 를 엽니다. 시험은 Node 20 이상에서 설치 없이 돌고, push와 PR마다 GitHub Actions에서도 돕니다.

```bash
node --test
```

## 고칠 때

js·css·html·아이콘을 고친 뒤에는 아래 명령을 한 번 돌립니다. 파일 내용으로 버전을 만들어 HTML과 `sw.js`에 넣어 주므로, 쓰던 사람에게 옛 파일이 남지 않습니다. 빠뜨리면 시험이 실패합니다.

```bash
node scripts/stamp.mjs
```

`main`에 push하면 GitHub Pages에 바로 배포됩니다.

### 도안 더하기

압축으로 뭉개지지 않은 원본 그림과 번호를 줍니다. 검은 선으로 닫힌 흰 자리가 칠할 칸이 됩니다. 이 도구에만 Python의 `pillow`와 `numpy`가 필요합니다.

```bash
python3 scripts/add_artwork.py 원본.png 41
```

그림, 작은 그림 두 크기, 선, 칸 지도가 만들어지면 `js/data/artworks.js`의 `ARTWORK_IDS`와 `ARTWORK_META`에 번호를 더하고 `stamp.mjs`를 돌립니다. 이미 있는 도안의 파일을 바꿨다면 `ARTWORK_VERSION`을 올립니다. 칸 모양까지 달라져 저장된 그림을 열 수 없을 때만 `ARTWORK_SAVE_VERSION`을 올립니다.

## 구조

```text
index.html, js/app.js            표준 모드
single.html, js/single-app.js    알람·케어 모드
js/screens/                      첫 화면, 목록, 색칠, 완성, 갤러리
js/ui/                           버튼·팔레트, 도안 그리기, 확대·이동, 창
js/utils/paint.js                칸 찾기와 색 합성
js/utils/storage.js              저장과 옛 기록 읽기
js/utils/viewport.js             확대·이동 계산
js/utils/progress.js             이어 칠하기·보관 규칙
js/data/                         도안, 색, 모드 목록
css/foundation/base.css          색·글자 크기·그림자 기준과 공통 부품
css/screens/                     화면별 배치
assets/images/                   도안과 작은 그림
assets/linelayers/, regionmaps/  도안마다의 선과 칸 번호
sw.js                            오프라인 저장
scripts/, tests/                 버전 맞추기, 도안 만들기, 시험
test-hub.html                    알람·케어 모드를 다른 앱처럼 불러 보는 화면
```

화면은 그림이 주인공입니다. 그림자는 그림에만 주고, 나머지는 글자와 얇은 선으로 그립니다. 색과 글자 크기는 `base.css`의 값만 씁니다.

## 저장되는 것

모두 브라우저의 localStorage에만 있고 서버로 보내지 않습니다.

| 키 | 내용 |
| --- | --- |
| `sori_progress_v1` | 도안마다 칠한 칸과 색, 되돌리기 횟수, 진행률 |
| `sori_gallery_v1` | 보관한 작품 |
| `sori_settings_v1` | 글씨 크기, 색감, 물결 표시 |
| `sori_thumb_v1_<도안>` | 목록에 보이는 칠하던 그림. 지워져도 다시 만들어짐 |
| `sori_single_recent_v1` | 알람·케어 모드에서 최근에 나온 도안 |

예전 형식의 기록도 그대로 읽습니다. 알람·케어 모드는 칠한 내용을 저장하지 않고 늘 빈 도안으로 시작합니다.

## 다른 앱에 넣기

알람·케어 모드는 끝날 때 `COLORING_SESSION_END` 메시지를 보냅니다. iframe이면 부모 창으로, React Native WebView 안이면 그 앱으로 갑니다. 사용자가 직접 돌아가거나, 완성한 뒤 25초 동안 누르지 않거나, 화면을 떠날 때 한 번 나갑니다. WebView 안에서 이미지를 저장하면 그림을 담은 `COLORING_SAVE_IMAGE`를 앱으로 보내 저장을 맡깁니다. 메시지에 담기는 값과 주소에 붙일 수 있는 값은 `test-hub.html`에서 직접 불러 보며 확인할 수 있습니다.
