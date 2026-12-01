# 9지부의 뜰 바닥 지도

대한민국의 행정구역 외곽선을 바탕으로 만든 아홉 지부의 산책용 안내도입니다. 제주와 주요 연안 섬을 포함했습니다. 이동 중에도 지부 소식을 선택할 수 있도록 서울·부산의 면적을 넓히고 먼바다의 작은 섬은 생략했습니다.

| 지부 | 안내도에서 묶은 지역 |
| --- | --- |
| 경기 | 경기도, 인천광역시 |
| 충청 | 충청북도, 충청남도, 대전광역시, 세종특별자치시 |
| 호남 | 전북특별자치도, 전라남도, 광주광역시 |
| 부산 | 부산광역시 |
| 강원 | 강원특별자치도 |
| 제주 | 제주특별자치도 |
| 경남 | 경상남도, 울산광역시 |
| 서울 | 서울특별시 |
| 대경 | 경상북도, 대구광역시 |

색이 칠해진 도형과 지부 감지는 같은 좌표를 씁니다. `districtAtUV(u, v)`는 해당 지부 ID를, 바다와 테두리에서는 `null`을 반환합니다. `districts`에는 지부 이름과 이동 가능한 대표 지점이 요청 순서로 들어 있습니다. 지도 왼쪽 위가 `(0, 0)`이고 오른쪽은 동쪽, 아래는 남쪽입니다.

원화의 가로세로 비율은 720 × 1044입니다. 3D용 `district-map.webp`는 WebGL에서 축소 렌더링할 수 있도록 1024 × 2048 텍스처로 저장했습니다. 게임에서 가로 10.44 m, 세로 약 15.13 m의 바닥에 매핑하면 지형과 글자가 원래 비율로 보입니다.

지리 원본은 QGIS에 포함된 `world_map.gpkg`의 `states_provinces` 레이어입니다. Natural Earth 1:10m Admin 1 v4.1.0의 단순화된 데이터를 Korea 2000 / Unified CS(EPSG:5179)로 투영한 뒤 지부별로 합쳤습니다. 지도에 인쇄한 한글 글꼴은 Noto Sans CJK KR·Noto Serif CJK KR입니다. [Natural Earth 행정구역 데이터](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) · [Natural Earth 이용 조건](https://www.naturalearthdata.com/about/terms-of-use/)

## 지도 파일 재생성

`design/map-source/geometry.json`은 지부별 통합 도형과 지부 대표 좌표입니다. 저장소의 전시 소스 루트에서 `python3 design/map-source/build_map.py --texture`를 실행하면 SVG 원본, 지부 감지 JavaScript와 게임용 WebP를 함께 만듭니다. WebP를 만들려면 Inkscape, Pillow와 위 한글 글꼴이 필요합니다. 원천 경계부터 다시 산출하려면 QGIS의 `world_map.gpkg`와 GDAL/OGR가 설치된 환경에서 `python3 design/map-source/derive_geometry.py`를 먼저 실행합니다.
