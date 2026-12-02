# UPT 공연장과 원형 객석

겨울 정원 서쪽에 낮은 야외무대가 서 있고, 동쪽으로 객석이 열린다. 중앙 리더가 어쿠스틱 기타를 연주하고 양쪽 두 명씩 마이크 앞에서 찬양한다. 무대에서 이어지는 부채꼴 포장은 바닥과 거의 같은 높이로 이어진다. 앞줄 여덟 자리와 뒷줄 열두 자리는 각각 분리된 원형 좌석이다.

## 공간 디자인

서울 대학로 마로니에공원의 야외공연장 사진을 참고해 밝은 장력막 지붕, 가는 강재 지지대, 개방된 공연 데크와 독립된 둥근 좌석을 작은 겨울 무대 크기에 맞춰 그렸다. 마로니에공원 주변 공연장과 미술관에 쓰이는 붉은 벽돌은 UPT 무대의 기단과 양끝 지붕받침에 적용했다. 공연장 이름표, 찬양팀, 무대 조명, 포장의 색 띠와 호박빛 목재 좌판은 전시관을 위해 제작한 요소다. 참고한 현장 사진과 건축 도면은 배포 파일에 포함하지 않았다.

- [서울문화포털의 마로니에 야외공연장 공간 소개](https://culture.seoul.go.kr/culture/culture/cultureSpace/view.do?facCode=102402&menuNo=200119)
- [종로문화재단의 시설 사진과 음향·조명 장비 안내](https://jfac.or.kr/site/main/content/malonie01)
- [서울시 내 손안에 서울의 2023년 현장 사진과 객석](https://mediahub.seoul.go.kr/archives/2007115)
- [종로문화플랫폼의 공원과 붉은 벽돌 건축 설명](https://culture.jongno.go.kr/media/ko/bbs/44/detail.do?pstSn=28)
- [건축공간연구원 건축도시정책정보센터의 재정비 설계 기록](https://www.aurum.re.kr/Bits/BuildingDoc.aspx?num=5130&page=1&tb=A)

## 모델과 배치

| 항목 | 적용값 |
| --- | --- |
| 무대 | 상판 너비 8.84m, 깊이 2.35m, 높이 0.42m |
| 지붕 | 최고점 4.30m, 오른쪽과 왼쪽 기둥 간 시야 개방 |
| 객석 | 안쪽 반지름 4.0m와 바깥쪽 반지름 6.4m의 두 호에 각각 8석, 12석 |
| 좌판 | 실제 원형 윤곽을 그린 목재 상판, 16면의 둥근 모서리와 석재 받침, 기준 상면 높이 0.46m |
| 포장 | 평평한 단일 면에 이음이 있는 석재와 세 줄의 벽돌 색 띠 표현 |
| 공연 | 연주 리더와 네 명의 보컬, 다섯 개의 마이크, 기타 스트로크와 음표 효과 |

공연장 로컬 좌표의 +Z가 객석 방향이다. 서쪽에 놓을 때 `uptStage.yaw = Math.PI / 2`를 쓰면 관객이 있는 +X 방향으로 무대가 열린다. `buildUptStage(faces, panel, box, materials, uptStage)`가 건축과 출연진을 만들고, `buildUptAudience(faces, panel, box, materials, uptStage, concertChairs)`가 포장과 좌석을 표시한다. 좌석의 `x`와 `z`는 월드 좌표이며 `width`는 원의 지름, `seat`는 좌판의 월드 높이다. 각 좌석의 위치·방향을 하나의 배치 배열에서 앉기 기능과 함께 사용한다.

`web/upt-stage.js`의 정적 형상과 공연 애니메이션은 WebGL과 소프트웨어 렌더러가 함께 사용한다. 화면 밖이나 먼 곳에서는 움직이는 면을 생략하고, 모션 감소 설정에서는 연주 자세와 음표가 고정된다.

## 원본과 재생성

`design/make_upt_court.py`는 NumPy와 Pillow로 벽돌 줄눈, 원형 목재 좌판, 부채꼴 포장을 절차적으로 그려 `web/assets`에 저장한다. 루트에서 `python3 design/make_upt_court.py` 명령을 실행한다. 이 세 WebP의 합계는 47,262바이트다. 출연진 얼굴과 UPT 이름표는 `design/make_upt_art.py`에서 생성한다.
