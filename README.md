# DCM 어워즈 미술관 · 눈과 빛 사이

온라인 교회 DCM 어워즈의 겨울 전시 시안입니다. 밝은 눈 들판, 무광 흑색의 직육면체 파빌리온, 열린 출입구, 목재와 따뜻한 회벽, 벤치와 액자 여섯 점으로 구성했습니다. 전시 가제와 여섯 작품은 이 시안을 위해 제작했습니다. 실제 출품, 수상 이력, 작가 및 행사를 뜻하지 않습니다.

## 관람

첫 화면 하단의 두 원형 버튼으로 외관·실내 건축 시안을 바꿉니다. **3D 전시 입장**을 누르면 실제 3차원 모델의 설원에서 시작합니다. **입구로 걸어가기**를 누르면 현관을 통과해 전시실에 도착합니다. WASD/방향키로 이동하고 드래그하거나 Q/E로 시선을 돌립니다. 휴대폰은 터치 이동 버튼과 한 손가락 드래그를 사용합니다. 이동 중 입력하면 안내 보행을 멈춥니다. 움직임 줄이기 설정에서는 즉시 도착합니다.

벽의 액자를 클릭하거나 작품 앞의 감상 버튼을 누르면 확대 이미지와 해설이 열립니다. 도록에서 고른 작품의 **전시장에서 보기**는 그 액자 앞에 방문자를 세웁니다. 공간 안내의 평면도에서 설원·현관·전시실로 이동할 수 있습니다. 전시 홈이나 Esc로 돌아옵니다. 소리 버튼은 잔잔한 바람 환경음을 켭니다.

## 내 PC에서 관람용 데모 실행

ZIP을 풀고 이 README가 있는 디렉터리에서 실행합니다. 브라우저가 HTTP로 JSON과 이미지를 읽습니다. 설치할 JavaScript 패키지는 없습니다.

Windows PowerShell:

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Linux/macOS:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

브라우저에서 http://127.0.0.1:8000/ 을 엽니다. 터미널의 Ctrl+C로 종료합니다. 정적 호스팅에는 dist/ 안의 파일을 그대로 배치합니다. http.server는 로컬 관람용입니다.

## 로컬 서버·브라우저 통신 예제

Python 3.12와 aiohttp 3.14.5에서 검증했습니다. 다음 명령들은 가상환경을 활성화하지 않고 해당 환경의 Python을 직접 실행합니다.

Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r server/requirements.txt
.\.venv\Scripts\python.exe server/verify.py
.\.venv\Scripts\python.exe server/service.py
```

Linux/macOS:

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r server/requirements.txt
.venv/bin/python server/verify.py
.venv/bin/python server/service.py
```

- http://127.0.0.1:8080/ 에서 같은 3D 사이트가 SQLite 도록을 사용합니다.
- http://127.0.0.1:8080/room-lab 을 두 개 창에서 엽니다. 평면도의 점들은 실제 WebSocket 연결입니다. 한 창에서 앞으로 이동해 두 창의 위치가 함께 변하는지 확인합니다. 두 사람이 겹쳐 시작할 때는 한 창에서 먼저 이동하세요.
- 방 초대 예시는 http://127.0.0.1:8080/room-lab?room=winter-1 입니다. 지정한 방이 가득 차면 가득 찼다고 표시합니다. 일반 입장은 빈 방을 찾습니다.
- server/verify.py는 임시 DB와 루프백 테스트 서버에서 독립적으로 실행됩니다. 카탈로그 일치, 두 연결의 동일 위치 수신, 퇴장, 30명 정원·31번째 새 방, 다른 방 격리, 중복표·비후보 차단을 검사합니다. 이는 기능 검사이며 현장 성능 보장 수치는 아닙니다.
- 서버는 기본적으로 이 PC에서만 접속할 수 있습니다. 첫 실행에 dcm-demo.sqlite3를 만들며 기존 DB는 덮어쓰지 않습니다. 다른 카탈로그를 시험할 때 별도 DB 경로를 주세요. 예: python server/service.py --db dcm-review.sqlite3.
- 정적 배포본의 3D 관람은 개인 관람 모드입니다. 방 예제는 로컬에서 통신·상태를 검토하는 별도 평면도입니다. 실제 3D 아바타 표시와 교회 계정 연결은 후속 단계입니다.

## 파일 안내

| 파일 | 역할 |
|---|---|
| dist/index.html, style.css, app.js | 전시 홈, 도록, 작품 상세, 안내·소리와 화면 전환 |
| dist/exhibition.json | 전시·작품·배치 원본 |
| dist/world.js | 3D 건축, 액자, 물체 충돌, 작품 클릭 판정 |
| dist/tour.js | 카메라, 키보드·터치 이동과 안내 동선 |
| dist/renderer.js, software.js | WebGL 및 같은 공간을 그리는 Canvas 대체 렌더러 |
| server/service.py, room-client.html | HTTP 카탈로그, 로컬 WebSocket 방과 브라우저 클라이언트 |
| server/verify.py | 통신 및 데이터 제약 재검증 |
| design/schema.sql | SQLite에서 실행되는 데이터 구조 |
| design/IMPLEMENTATION_KO.md | 서버와 브라우저 계약, 단계별 개발·검수, 운영 계획 |
| design/ASSETS.md | 예시 이미지 출처와 제작 프롬프트, 글꼴 정보 |
| design/make_materials.py, make_snow.py | 3D 재질을 재생성하는 선택적 도구. 실행에는 Pillow와 NumPy 사용 |

## 시안 작품 교체

정적 시안에서는 dist/assets 에 새 이미지를 넣고 dist/exhibition.json에서 해당 작품의 image, alt, title, en, description, kind를 수정합니다. 기존 id를 유지하면 도록과 벽 액자의 연결이 유지됩니다. wall은 back/right/left, offset은 벽을 따라 이동하는 미터 단위 위치입니다. 현재 액자는 정방형이며 비정방형 실작품은 원본 비율 보존과 작품별 프레임 크기를 적용할 다음 단계의 대상입니다. 기존 시안 이미지를 대체할 때 출품자 크레디트와 이용 동의 상태를 함께 확인합니다. 관리자 화면에서 직접 교체하는 절차는 설계서 4단계에 있습니다.

