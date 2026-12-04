# PDF 제작 원고

[최신 운영 매뉴얼](../DCM_Gallery_Operator_Guide_KO.pdf)은 관람·운영 화면의 실제 안내를 바탕으로 제작했습니다. PDF를 편집할 때는 아래 스크립트와 입력 원고를 함께 사용합니다. 완성 문서를 읽거나 미술관 서버를 실행할 때는 이 도구를 설치할 필요가 없습니다.

| 만들 문서 | 스크립트 | 원고와 도면 |
| --- | --- | --- |
| 초기 설계서 | `design_v1.py` | v1 작품 목록과 건축 시안, 웹 이미지 |
| v3·v4·v5 운영 매뉴얼 | `operator_v3.py`, `operator_v4.py`, `operator_v5.py` | `inputs/`에 보관한 각 버전의 온라인 운영 안내와 당시 공원 좌표 |
| v6 운영 매뉴얼 | `operator_v6.py` | 보관한 `inputs/guide-v6.html`과 `inputs/park-v6.json` |
| v7 운영 매뉴얼 | `operator_v7.py` | 보관한 `inputs/guide-v7.html`, 당시 무대 이미지와 지부 지도 |
| UPT 공연장 찾아가기·좌석 안내도 | `render_upt_concert_guide.py` | 실제 공연장, 원형 좌석과 망대 진입로 좌표 |
| v8.0 운영 매뉴얼 | `operator_v8.py` | 보관한 `inputs/guide-v8.html`과 서쪽 공연장 도면 |
| v8.1 운영 매뉴얼 | `operator_v8_1.py` | 보관한 `inputs/guide-v8_1.html`과 서쪽 공연장 도면 |
| v8.2 운영 매뉴얼 | `operator_v8_2.py` | 보관한 `inputs/guide-v8_2.html`과 서쪽 공연장 도면 |
| v8.3 운영 매뉴얼 | `operator_v8_3.py` | 보관한 `inputs/guide-v8_3.html`, 서쪽 공연장 모델 이미지와 무대·좌석 좌표 |
| v9.0 운영 매뉴얼 | `operator_v9.py` | 보관한 `inputs/guide-v9.html`, 공원·공연장 도면과 관람객·채팅 운영 절차 |
| v9.1 운영 매뉴얼 | `operator_v9_1.py` | [온라인 운영 안내](../../gallery/web/guide.html), 격일 낮 눈발과 3분 발자국, 9지부 야간 조명 |

저장소 최상위 폴더에서 Python 가상환경을 만들고 아래 명령을 실행합니다. Ubuntu·Debian에서는 `fonts-noto-cjk` 패키지에 들어 있는 Noto Sans CJK Regular·Bold와 Noto Serif CJK Regular 글꼴을 사용합니다. 다른 경로에 설치된 경우 `.ttc` 파일들이 있는 폴더를 `DCM_FONT_DIR` 환경 변수로 지정하세요.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r docs/build/requirements.txt
python docs/build/render_upt_concert_guide.py
python docs/build/operator_v9_1.py
python docs/build/design_v1.py
```

새 PDF와 임시 글꼴은 `docs/build/output/`에 저장됩니다. 보관 PDF는 `docs/`와 `docs/archive/`에 있습니다. 같은 문구로 재생성해도 PDF 생성기 버전이나 글꼴에 따라 파일 크기가 달라질 수 있습니다.
