# DCM AWARDS · 눈과 빛 사이

설원에 세운 온라인 교회 미술관입니다. 아바타로 전시장과 공원을 걸으며 작품을 감상하고, 투표가 열리면 전시장에서 바로 한 표를 보낼 수 있습니다. 여섯 점의 시안 작품을 지나 감람나무 망대 뒤 서쪽 야외공연장에서 찬양을 듣고, 동쪽 대한민국 지도에서 아홉 지부의 소식을 읽을 수 있습니다.

**[미술관 입장](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/)**　·　[작품 도록](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/#collection)　·　[투표·수상](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/awards)　·　[운영 매뉴얼 PDF](docs/DCM_Gallery_Operator_Guide_KO.pdf)

[![눈 덮인 들판에 자리한 검은 목재 파빌리온의 외관 시안](gallery/web/assets/exterior.webp)](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/)

## 처음 오셨다면

| 하고 싶은 일 | 시작하는 방법 |
| --- | --- |
| 전시 둘러보기 | [미술관 홈](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/)에서 닉네임을 직접 입력하거나 **랜덤 닉네임 → 입장하기**를 누르면 홀에서 시작합니다. **홈 둘러보기 → 공원 산책**으로 바깥에서 시작할 수 있습니다. 바닥을 클릭하거나 탭하면 그 지점까지 걸어갑니다. |
| 원하는 작품 찾기 | [작품 도록](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/#collection)에서 작품을 고르고 **전시장에서 보기**를 누르세요. 관람 중에는 오른쪽 아래 미니맵에서도 작품 앞으로 이동할 수 있습니다. |
| 공연 보러 가기 | [UPT 공연장](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/?visit=upt)에서 다섯 명의 찬양팀을 만나세요. 중앙 리더가 기타를 칩니다. 망대 뒤 돌길을 따라가면 무대 앞에 둥근 의자가 두 줄로 펼쳐집니다. 앞줄 8석·뒷줄 12석 중 빈자리 곁에서 휴대폰은 **앉기**, PC는 **F**를 누르세요. |
| 우리 지부 소식 읽기 | [9지부의 뜰](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/?visit=districts) 바닥 지도에서 원하는 지부 색 위로 걸어가 **지부 소식**을 누르세요. 미니맵의 **지도에서 지부로 이동**으로도 갈 수 있습니다. |
| 한 표 보내기 | 홀 중앙의 투표함, 작품 상세의 **이 작품에 투표**, 또는 [투표·수상 화면](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/awards)을 엽니다. 진행 중인 회차에서 작품을 선택하고 배부받은 투표권을 제출하면 접수번호가 표시됩니다. |
| 전시나 행사를 운영하기 | [운영실](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin)에 로그인합니다. [온라인 운영 매뉴얼](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/guide)에는 작품 게시부터 수상 발표, 백업까지 화면 순서대로 설명되어 있습니다. |
| 코드를 실행하거나 수정하기 | [현재 소스](gallery/)를 열거나 [v9.1 실행용 ZIP](downloads/DCM_Awards_Park_v9_1.zip)을 받으세요. |

**v9.1 관람과 운영**　홈 아래 공간 안내, 관람 방법, 투표·수상, 운영 관리, 소스 ZIP 다운로드를 모두 밑줄 글자로 통일했습니다. 오른쪽 창문 앞으로 걸으며 점프하면 홀과 공원을 오갈 수 있습니다. 눈밭의 발자국은 다른 방문자와 공유되며 찍힌 순간부터 3분간 남습니다. 겨울 모자와 목도리를 두른 작은 아바타의 이름은 머리 위와 채팅에 표시됩니다. 운영실의 **접속자 → 전체 채팅 끄기 / 켜기**는 즉시 적용됩니다. **랜덤 닉네임**에서 한 줄에 한 이름씩 편집하고 **변경 게시**를 누르면 새 추천 목록을 사용합니다. [v9 운영 안내](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/guide#social)

**공원의 낮과 밤**　실제 24분 동안 공원의 하루가 흐릅니다. 주기를 바꾸려면 [gallery/web/daylight.js](gallery/web/daylight.js)의 `DAY_CYCLE_MINUTES = 24`에서 분 값만 변경한 뒤 빌드·재배포합니다. 새벽빛과 노을이 눈밭에 번지고 밤에는 달과 별이 뜹니다. 공원 시간으로 이틀마다 오전 10시~오후 2시에는 야외에 가벼운 눈이 내립니다. 실제 48분마다 약 4분입니다. 9지부의 뜰 네 모서리에 놓인 가로등은 바닥 지도와 입구 안내판을 비춥니다. 공원 가로등 23개와 미술관 처마·망대·다리·공연장의 알전구가 해 질 무렵부터 길을 밝힙니다. 운영실의 **둘레길·공원 → 산책로 조명**에서 야간 점등을 설정할 수 있습니다. [공원 산책 바로가기](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/?visit=outside)

![같은 자리에서 본 공원의 한낮과 한밤. 밤에는 다리와 미술관 처마에 알전구가 켜집니다.](docs/images/park-day-and-night.jpg)

**관람 조작**　PC에서는 `WASD` 또는 방향키로 걷고, 화면을 드래그해 시선을 돌립니다. 마우스 휠을 위로 굴리면 확대, 아래로 굴리면 축소됩니다. `V`는 시점 변경, `F`는 앉기·일어서기, `T`는 대화입니다. 휴대폰은 왼손으로 조이스틱을 밀어 걷고, 오른손으로 화면을 밀어 시선을 돌립니다. 오른쪽 세로 슬라이더를 위아래로 밀어 0.5배에서 2.5배까지 조절할 수 있습니다. PC와 휴대폰 모두 기본 배율은 1배입니다. 앞으로 밀면서 오른쪽 **점프**를 누르면 달리듯 앞으로 뜁니다. 바닥을 탭한 뒤 화면을 드래그하면 목적지까지 걸으며 둘러볼 수 있습니다. 상단의 **나 포함** 숫자는 3D 관람 탭 수입니다. 혼자 입장하면 1명이 표시됩니다. 대화에서는 한글 조합을 마친 뒤 엔터나 **보내기**를 누르세요. 입력칸이 비면 다음 문장을 쓸 수 있습니다. 야외 벤치에 앉아 **묵상하기**를 누르면 **세계대 언약**을 읽을 수 있습니다.

[![감람나무 망대 뒤의 흰 막 지붕과 둥근 관객석, 기타 리더와 네 명의 보컬](docs/images/upt-west-stage.jpg)](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/?visit=upt)

**공연장과 지부 운영**　망대와 둘레길에서는 전시 소리를 듣습니다. 공연장 객석에 들어오면 공연 음악으로 바뀌고, 나오면 이전 소리가 이어집니다. 기본 곡은 이 전시를 위해 만든 기타 반주 **겨울 뜰의 찬양 연주**입니다. 운영실에서 유튜브 영상 주소나 직접 올린 음원으로 교체할 수 있습니다. 지부별 공개 소식은 새 글부터 표시되며, 글을 올리기 전에는 빈 게시판이 열립니다. [공연장·객석 배치도](docs/images/upt-concert-guide.png) · [마로니에공원 참고 자료와 무대 설계](gallery/design/UPT_COURT_KO.md) · [공연장 음악 편집](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#concert) · [9지부 소식 편집](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#districts) · [지부 구역과 지도 원본](gallery/design/MAP_SOURCE_KO.md)

## 내 PC에서 열기

1. [Node.js](https://nodejs.org/ko/download)를 설치합니다. 프로젝트의 최소 버전은 **22.16.0**이며, 이 저장소는 **Node.js 24**에서 검증했습니다. 터미널에서 `node --version`으로 확인하세요.
2. 저장소 전체를 받았다면 압축을 푼 뒤 **`gallery` 폴더**에서 터미널을 여세요. 위의 v9.1 실행용 ZIP을 받았다면 압축을 푼 폴더 안에서 **`package.json`이 있는 위치**를 여세요.
3. 다음 명령으로 서버를 시작합니다. 추가 npm 패키지 설치는 필요 없습니다.

```sh
npm start
```

4. 브라우저에서 [내 PC의 미술관](http://127.0.0.1:8000/)을 엽니다. 실행 중에는 터미널을 열어 두고, 종료할 때 `Ctrl+C`를 누르세요.

**운영실도 사용하려면** 같은 폴더에서 서버를 종료한 뒤 아래 두 명령을 실행하세요. 첫 명령에서 운영 아이디와 비밀번호를 직접 정합니다. 서버가 다시 시작되면 [내 PC의 운영실](http://127.0.0.1:8000/admin)에 로그인합니다. 이 PC의 전시 데이터와 업로드 파일은 `.room-data/`에 저장됩니다. 운영 계정을 설정한 뒤 [서버 상태](http://127.0.0.1:8000/api/health)를 열면 `version` 값이 `9.1.0`으로 표시됩니다.

```sh
node scripts/set-admin.mjs
npm start
```

## 운영 매뉴얼에서 바로 찾기

| 작업 | 매뉴얼 위치 | 운영 화면 |
| --- | --- | --- |
| 작품 추가·교체, 실내 16곳과 둘레길 12곳의 배치 | [1–2쪽 · 작품과 미니맵](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=1) | [운영실](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin) |
| 벤치 묵상 본문 편집, 음원과 접속자 관리 | [3–4쪽 · 묵상과 현장 운영](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=3) | [세계대 언약 편집](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#readings) |
| 투표 회차 열기, 투표권 배부, 동점 처리와 수상 발표 | [5–6쪽 · 투표와 수상](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=5) | [투표·수상 운영](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#awards) |
| 동시 입장 정원 설정과 리허설 | [7쪽 · 전시장 정원](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=7) | [접속자와 정원](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#visitors) |
| 백업, 새 서버 이전, 장애 복구, API 확인 | [8–10쪽 · 백업과 인수인계](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=8) | [온라인 매뉴얼](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/guide) |
| 공연곡·YouTube 영상·음량 변경 | [11쪽 · UPT 공연장](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=11) | [공연장 음악](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#concert) |
| 지부별 소식 작성·공개 | [12쪽 · 9지부의 뜰](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=12) | [9지부 소식](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#districts) |
| 닉네임 편집, 전체 채팅 끄기·켜기, 창문·눈길, 낮밤 주기 설정 | [13쪽 · v9 관람객과 행사](docs/DCM_Gallery_Operator_Guide_KO.pdf#page=13) | [랜덤 닉네임](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#nicknames) · [채팅 관리](https://dcm-winter-gallery.jk-park-3802.chatgpt.site/admin#visitors) |

## 설계와 소스 자료

| 자료 | 내용 |
| --- | --- |
| [설계서 PDF](docs/DCM_Awards_Design_KO.pdf) | 초기 시안의 외관·실내 평면과 동선, 작품 여섯 점, 데이터 구조, 개발 로드맵을 담은 5쪽 문서입니다. 현재 기능과 운영 방법은 v9.1 매뉴얼을 기준으로 봅니다. |
| [기술 README](gallery/README.md) · [구현 설계서](gallery/design/IMPLEMENTATION_KO.md) | 3D 장면과 아바타, 실시간 통신, 전시 게시, 투표 집계, 운영 데이터의 저장·복원 방식을 설명합니다. |
| [관람·운영 화면](gallery/web/) · [서버](gallery/server/) · [DB 변경 이력](gallery/drizzle/) · [빌드·검증 스크립트](gallery/scripts/) | 실제 배포한 v9.1과 대조한 프로그램 원본입니다. 로컬에서는 Node.js와 SQLite, 배포 환경에서는 Worker와 D1·R2를 사용합니다. |
| [외관 원본](docs/images/gallery-exterior.png) · [실내 원본](docs/images/gallery-interior.png) · [작품 여섯 점 원화](docs/images/artwork-atlas.png) | 건축 시안과 작품 이미지의 원본 PNG입니다. [이미지 제작 기록](gallery/design/ASSETS.md)과 [글꼴 라이선스](gallery/web/assets/font-license.txt)를 함께 확인할 수 있습니다. |
| [버전별 소스와 이전 매뉴얼](docs/archive/README.md) · [v2.1 ZIP](downloads/DCM_Awards_Park_v2_1.zip) | 초기 시안부터 v9.1까지 변경 단계를 비교하고 당시 소스와 안내를 확인할 수 있습니다. |
| [음원 리허설 샘플](docs/examples/audio/) | 배경음악 업로드와 재생을 연습하는 2초 테스트 음원입니다. WAV·MP3·Ogg Vorbis·Ogg Opus 형식이 들어 있습니다. |
| [PDF 제작 파일](docs/build/README.md) | 설계서와 버전별 운영 매뉴얼을 다시 조판할 때 사용하는 스크립트, 도면 좌표와 원고입니다. |

**개발자 검증**　`gallery` 폴더에서 다음 두 명령을 순서대로 실행합니다. 빌드에는 Python 3.10 이상이 필요합니다. Windows에서는 첫 줄을 `py -3 scripts/build.py`로 실행할 수 있습니다.

```sh
python3 scripts/build.py
npm run verify
```

휴대폰 화면 320×640, 390×844, 568×320, 844×390, 768×1024에서 홈 하단 링크의 높이와 간격을 확인했습니다. 모바일에서 미니맵은 **+**로 펼칩니다.

검증은 임시 데이터베이스로 입장 정원, 다중 접속, 착석과 대화, 작품 게시, 음원, 중복 투표 방지, 동점 처리, 결과 보존과 소스 ZIP의 일치를 확인합니다. 20명 동시 착석, 아홉 구역의 중심·경계, 공연곡 전환 데이터와 지부 소식 공개·비공개도 검증합니다. 실제 행사를 준비할 때는 운영 매뉴얼 7쪽의 기기별 리허설 절차를 따르세요.
