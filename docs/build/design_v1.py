from pathlib import Path
from settings import GALLERY, INPUTS, OUTPUT, font_dir
from io import BytesIO
import json,math
import fitz
from PIL import Image
from fontTools import subset
from fontTools.ttLib import TTCollection

assets = GALLERY / 'web' / 'assets'
dst = OUTPUT / 'DCM_Awards_Design_KO.pdf'
works=json.loads((INPUTS/'exhibition-v1.json').read_text(encoding='utf-8'))['works']
source=Path(__file__).read_text(encoding='utf-8')+json.dumps(works,ensure_ascii=False)
fonts={}
for name,file in [('Serif','NotoSerifCJK-Regular'),('Sans','NotoSansCJK-Regular'),('Bold','NotoSansCJK-Bold')]:
    f=TTCollection(font_dir / (file+'.ttc')).fonts[1]
    ss=subset.Subsetter(options=subset.Options(retain_gids=True))
    ss.populate(text=source+''.join(chr(i) for i in range(32,127)))
    ss.subset(f);out=BytesIO();f.save(out);b=out.getvalue();fonts[name]=(b,fitz.Font(fontbuffer=b))
paper=(.977,.974,.958);ink=(.11,.14,.13);muted=(.34,.37,.35);rust=(.59,.27,.17);line=(.82,.82,.78);cream=(.94,.92,.87)
W,H=842,595;doc=fitz.open()
def rect(p,x,y,w,h,fill,stroke=None,width=.7):
    p.draw_rect(fitz.Rect(x,y,x+w,y+h),color=stroke,fill=fill,width=width,overlay=True)
def lin(p,x1,y1,x2,y2,color=line,width=.7):p.draw_line((x1,y1),(x2,y2),color=color,width=width)
def txt(p,x,y,s,n=11,font='Sans',color=ink):
    p.insert_text((x,y),s,fontsize=n,fontname=font,color=color)
def wrap(p,x,y,s,width,sz=11,leading=17,font='Sans',color=muted):
    f=fonts[font][1]; lines=[];cur=''
    for t in s.split():
        test=(cur+' '+t).strip()
        if cur and f.text_length(test,fontsize=sz)>width:lines.append(cur);cur=t
        else:cur=test
    if cur:lines.append(cur)
    for i,t in enumerate(lines):txt(p,x,y+i*leading,t,sz,font,color)
    return y+len(lines)*leading
def picture(p,file,x,y,w,h,crop=True):
    im=Image.open(file).convert('RGB')
    if crop:
        iw,ih=im.size;ar=w/h
        if iw/ih>ar:nw=ih*ar;im=im.crop(((iw-nw)/2,0,(iw+nw)/2,ih))
        else:nh=iw/ar;im=im.crop((0,(ih-nh)/2,iw,(ih+nh)/2))
    buf=BytesIO();im.save(buf,'JPEG',quality=90,optimize=True)
    p.insert_image(fitz.Rect(x,y,x+w,y+h),stream=buf.getvalue(),keep_proportion=not crop)
def page(section):
    p=doc.new_page(width=W,height=H);rect(p,0,0,W,H,paper)
    for name,(b,f) in fonts.items():p.insert_font(fontname=name,fontbuffer=b)
    txt(p,38,32,'DCM   /   AWARDS MUSEUM',11,'Bold')
    txt(p,638,32,'온라인 교회 미술관   /   겨울 시안',10,'Sans',muted)
    lin(p,38,43,804,43);lin(p,38,556,804,556)
    txt(p,38,577,section,9,'Sans',muted);txt(p,711,577,'2026.12.01    /    '+str(len(doc)).zfill(2),9,'Sans',muted)
    return p
def title(p,up,heading):
    txt(p,38,69,up,10,'Bold',rust);txt(p,38,107,heading,29,'Serif')
def table(p,x,y,width,splits,rows,gaps):
    for i,row in enumerate(rows):
        h=gaps[i];lin(p,x,y,x+width,y)
        for j,text in enumerate(row):
            colx=x+sum(splits[:j])+5
            wrap(p,colx,y+18,text,splits[j]-11,10,14,'Bold' if j==0 else 'Sans',ink if j==0 else muted)
        y+=h
    lin(p,x,y,x+width,y)
    return y
p=page('공간 콘셉트 · 외관')
title(p,'WINTER EXHIBITION     /     DESIGN PREVIEW','눈과 빛 사이')
txt(p,553,101,'DCM 어워즈 겨울 기획전 · 관람용 데모 v1',12,'Sans',muted)
picture(p,assets/'exterior.webp',38,127,766,291)
txt(p,38,456,'설원 한가운데, 검은 미술관',19,'Serif')
wrap(p,38,483,'밝은 한낮의 눈 들판에 직육면체 건물 하나를 놓았습니다. 짙은 세로 목재 외장과 입구 옆 작은 십자가가 온라인 교회 전시장의 위치를 알려 줍니다.',365)
txt(p,435,456,'관람자가 만나는 첫 장면',19,'Serif')
wrap(p,435,483,'홈에서는 외관과 실내 시안을 보고, 3D로 입장하면 눈길에서 출발합니다. 열린 입구를 통과하면 바닥이 눈에서 참나무색 목재로 바뀝니다.',365)
p=page('공간 콘셉트 · 실내와 동선')
title(p,'INTERIOR     /     FLOOR PLAN','따뜻한 실내와 관람 동선')
picture(p,assets/'interior.webp',38,128,461,222)
txt(p,38,377,'목재 천장 · 중앙 벤치 · 작품 조명',16,'Serif')
wrap(p,38,402,'외관과 실내 이미지는 공간의 분위기를 제안하는 건축 시안입니다. 실제 보행 장면은 별도로 구성한 3D 모델이며, 전시실에는 도록과 동일한 여섯 점을 배치했습니다.',446)
x,y=535,148; sx,sz=14.0,14.0;ww,hh=17.2*sx,12.4*sz
rect(p,x,y,ww,hh,cream);lin(p,x,y,x+ww,y,ink,3);lin(p,x,y,x,y+hh,ink,3);lin(p,x+ww,y,x+ww,y+hh,ink,3)
mid=x+ww/2;lin(p,x,y+hh,mid-2.25*sx,y+hh,ink,3);lin(p,mid+2.25*sx,y+hh,x+ww,y+hh,ink,3)
for i,w in enumerate(works):
    if w['wall']=='back':
        xi=mid+w['offset']*sx;lin(p,xi-11,y+5,xi+11,y+5,rust,3);txt(p,xi-6,y+20,w['no'],9,'Bold',rust)
    else:
        yi=y+hh/2+w['offset']*sz;xi=x+ww-4 if w['wall']=='right' else x+4
        lin(p,xi,yi-11,xi,yi+11,rust,3);txt(p,xi-17 if w['wall']=='right' else xi+5,yi+4,w['no'],9,'Bold',rust)
rect(p,mid-22,y+hh/2-6,44,12,(.6,.44,.29));txt(p,mid-14,y+hh/2+22,'벤치',10,'Sans',muted)
lin(p,mid,y+hh-12,mid,y+hh+26,rust,1.8);lin(p,mid-3,y+hh-7,mid,y+hh-12,rust,1.8);lin(p,mid+3,y+hh-7,mid,y+hh-12,rust,1.8)
txt(p,mid-28,y+hh+42,'설원에서 입장',10,'Bold',rust)
txt(p,527,401,'가상공간 규모',16,'Serif')
wrap(p,527,425,'외곽 약 17.2 × 12.4 m, 지붕 약 4.5 m, 관람 눈높이 1.65 m. 가상 동선을 정하기 위한 설계값입니다.',260,10,16)
rect(p,38,480,766,54,(.931,.935,.91))
txt(p,50,503,'조작',11,'Bold');txt(p,101,503,'PC는 WASD·방향키로 걷고 드래그 또는 Q/E로 시선을 돌립니다.',10)
txt(p,101,521,'휴대폰은 이동 버튼과 드래그를 사용합니다. 공간 안내에서 원하는 지점으로 바로 이동할 수 있습니다.',10)
p=page('시안 작품 도록')
title(p,'COLLECTION     /     SIX STUDIES','여섯 점의 시안 작품')
txt(p,412,101,'AI로 제작한 예시 작품입니다. 실제 출품과 수상 결과는 추후 등록합니다.',10,'Sans',muted)
for i,w in enumerate(works):
    x=38+(i%3)*257;y=129+(i//3)*209
    rect(p,x,y,244,194,(.951,.946,.925))
    picture(p,assets/('work-'+w['no']+'.webp'),x+6,y+7,115,115)
    txt(p,x+132,y+27,'WORK  '+w['no'],10,'Bold',rust)
    wrap(p,x+132,y+52,w['title'],103,14,19,'Serif',ink)
    txt(p,x+132,y+91,w['kind']+' 형식',10,'Sans',muted)
    wrap(p,x+9,y+142,w['description'],227,9.3,14)
p=page('구현 설계 · 데이터와 코드')
title(p,'IMPLEMENTATION     /     DATA MODEL','웹 데모와 서버 설계')
txt(p,39,136,'프로그램',14,'Bold');txt(p,209,136,'읽고 쓰는 데이터',14,'Bold');txt(p,506,136,'현재 실행 범위',14,'Bold')
table(p,38,148,766,[166,298,302],[
 ('3D 관람 브라우저','exhibition.json의 작품 ID·이미지·배치','같은 ID로 벽 액자와 도록을 연결. WebGL 및 Canvas 대체 렌더링.'),
 ('로컬 도록 서버','exhibitions → placements → works → assets','SQLite에서 시드 6점을 복원. 실제 JSON API로 같은 브라우저 화면에 제공.'),
 ('로컬 방 서버','방, 연결 ID, 위치, 입력 순번을 메모리에 유지','WebSocket과 별도 평면도. 같은 방에 위치 전달, 30명 정원과 초과 방 배정.'),
 ('투표·수상 설계','ballot_rounds → candidates → votes → awards','SQL 제약을 시험. 실제 투표권 발급, 투표 화면·개표·공개 API는 후속 구현.'),
 ('운영·행사 설계','staff · events · audit_log','역할, 전시 및 행사 발행, 변경 이력, 백업·복구 절차를 설계.')
],[48,51,51,51,45])
txt(p,38,426,'소스에서 시작할 위치',17,'Serif')
wrap(p,38,451,'dist/world.js와 tour.js가 건축·동선을 담당합니다. server/service.py와 room-client.html은 실제 서버와 브라우저 간 요청·응답을 보여줍니다. design/schema.sql은 저장 구조, design/IMPLEMENTATION_KO.md는 다음 단계의 API와 검수 기준을 담습니다.',755,11,17)
txt(p,38,520,'현재 공개 범위는 소유자 검토용입니다. 로컬 통신 실습과 배포된 1인 관람은 각각 독립적으로 실행합니다.',10,'Bold',rust)
p=page('개발 로드맵 · 인수인계')
title(p,'DELIVERY     /     RELEASE SEQUENCE','다음 단계와 검수 기준')
txt(p,38,131,'순서',11,'Bold',rust);txt(p,142,131,'만들 기능',11,'Bold',rust);txt(p,409,131,'다음 단계로 넘어가는 기준',11,'Bold',rust)
table(p,38,141,766,[102,267,397],[
 ('01  행동','아바타, 앉기·일어서기, 인사','같은 벤치를 두 사람이 선택했을 때 서버가 자리 하나를 배정.'),
 ('02  다중 접속','실제 3D 아바타, 방과 재접속','다른 기기에서 같은 위치·동작을 확인. 재접속 뒤 중복 캐릭터 없음.'),
 ('03  저장','원본·웹 이미지, 전시 버전과 배치','서버 재시작 및 복원 뒤 같은 작품과 배치가 다시 열림.'),
 ('04  관리자','업로드, 교체, 미리보기, 발행','큐레이터만 수정. 실패 시 직전 전시가 관람객에게 그대로 제공됨.'),
 ('05  투표','투표권, 기간, 중복 방지','동일 투표권의 재시도로 표가 늘지 않음. 마감 이후 입력 차단.'),
 ('06  수상자','득표 집계, 동률 처리, 확정·공개','규칙과 후보를 고정하고 같은 표로 재집계한 결과가 일치.'),
 ('07  이벤트','개관·공동 관람·시상식, 예약·취소','한국 시각으로 안내. 행사 중 새로 들어오는 기기에도 상태 반영.'),
 ('08  인수인계','담당자별 권한과 배포·복구 문서','다른 담당자가 새 PC에서 실행하고 작품 교체와 전시 복원 완료.'),
 ('09  서버 운영','모니터링, 비용 알림, 백업과 복원','부하 시험·장애 복구 리허설 후 교회 공개 범위를 확장.')
],[35,36,35,36,35,35,36,36,36])
rect(p,38,485,766,53,(.931,.935,.91))
wrap(p,51,506,'실제 투표 전에 주최 측이 정할 사항은 투표 자격, 부문별 표 수, 관객표와 심사표의 관계, 동률 처리와 결과 공개 시각입니다. 현재 설계의 초기값은 한 회차에 한 사람당 한 표입니다.',735,10,17)
doc.set_metadata({'title':'DCM 어워즈 미술관 · 눈과 빛 사이','subject':'겨울 전시 시안과 데모 구현 설계','author':'DCM 어워즈 미술관 제작 시안'})
doc.save(dst,garbage=4,deflate=True)
print(dst, dst.stat().st_size)
