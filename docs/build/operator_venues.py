from pathlib import Path
from settings import GALLERY, INPUTS, OUTPUT, font_dir
from xml.sax.saxutils import escape
import json,re,subprocess
from lxml import html
from fontTools.ttLib import TTFont as FT
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle,PageBreak,Flowable,KeepTogether,Image

def build(version,minor=0):
 edition=f'{version}.{minor}'
 file_version=f'{version}_{minor}' if minor else str(version)
 guide=GALLERY/'web/guide.html' if (version,minor)>=(9,1) else INPUTS/f'guide-v{file_version}.html'
 tree=html.fromstring(guide.read_text(encoding='utf-8'))
 base='https://dcm-winter-gallery.jk-park-3802.chatgpt.site'
 out=OUTPUT / f'DCM_Gallery_Operator_Guide_v{file_version}_KO.pdf'
 sections={v.get('id'):v for v in tree.xpath('//main/section')}
 def txt(n):return ' '.join(n.text_content().split())
 ink='#263B30';muted='#56685D';green='#315B46';tan='#99683A';line='#CBD4C8';pale='#EBF1E8'
 extra='운영실 열기 사용 설명서 전시와 공원 실제 배치도 관람과 게시 순서 미술관 운영실 전시관 입구 강가 둘레길 쉼터 북쪽이라 서쪽 동쪽 산책로 공원 벤치 강 물가 근처에서 앞쪽으로 이동하면서 점프한 뒤 좌판에 섭니다. 자료 보관 행사 종료 및 인수인계 전시 작품 교체 관람객 위치 조회 편집 이력 복원 캠페인 실제 연결 조건 업무 선택 온라인 교회 운영실 메뉴 할 수 있는 일 운영 시각 주소 공간 체험 직접 연결 HTTPS 참고'
 chars=set((INPUTS/'park-v6.json').read_text(encoding='utf-8')+txt(tree)+extra+base+Path(__file__).read_text(encoding='utf-8') +'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz /·×→–—.%{}()-:,+[]#?')
 # Convert only the printed Korean/Latin glyphs to embedded TrueType contours.
 for bold,name in [(False,'DCMBody'),(True,'DCMBold')]:
  src=FT(font_dir / ('NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc'),fontNumber=1)
  cmap=src.getBestCmap();gs=src.getGlyphSet();units=src['head'].unitsPerEm
  chars2=sorted(ord(c) for c in chars if ord(c) in cmap)
  order=['.notdef']+['u%05X'%c for c in chars2];glyphs={};metrics={}
  for new,old in [('.notdef','.notdef')]+[(('u%05X'%c),cmap[c]) for c in chars2]:
   pen=TTGlyphPen(None);gs[old].draw(Cu2QuPen(pen,1.0,reverse_direction=True));glyphs[new]=pen.glyph();metrics[new]=src['hmtx'][old]
  fb=FontBuilder(units,isTTF=True);fb.setupGlyphOrder(order);fb.setupCharacterMap({c:'u%05X'%c for c in chars2});fb.setupGlyf(glyphs);fb.setupHorizontalMetrics(metrics);fb.setupHorizontalHeader(ascent=950,descent=-240)
  fb.setupNameTable({'familyName':name,'styleName':'Regular','psName':name,'fullName':name});fb.setupOS2(sTypoAscender=950,sTypoDescender=-240,usWinAscent=1100,usWinDescent=300);fb.setupPost();fb.setupMaxp();f=OUTPUT/(name+f'-v{version}.ttf');fb.save(f);pdfmetrics.registerFont(TTFont(name,str(f)))
 pdfmetrics.registerFontFamily('DCMBody',normal='DCMBody',bold='DCMBold')
 def style(name,font='DCMBody',size=10.1,leading=16.4,color=ink,**kw):
  return ParagraphStyle(name,fontName=font,fontSize=size,leading=leading,textColor=colors.HexColor(color),wordWrap='CJK',spaceAfter=0,**kw)
 S={'body':style('body'),'lead':style('lead',size=11,leading=18.3),'title':style('title','DCMBold',23,32),'h':style('h','DCMBold',14,21,green),'tiny':style('small',size=8.4,leading=13,color=muted),'table':style('tb',size=9.2,leading=14.3),'tag':style('tag','DCMBold',9,13,tan),'num':style('num','DCMBold',10,17,green)}
 P=lambda t,k='body':Paragraph(t,S[k])
 def markup(el):
  t=escape(el.text or '')
  for child in el:
   val=markup(child)
   if child.tag=='b':t+='<b>'+val+'</b>'
   elif child.tag=='br':t+='<br/>'
   else:t+=val
   t+=escape(child.tail or '')
  return t
 body=[]
 def title(s,k):body.extend([P(k,'tag'),Spacer(1,5),P(s,'title'),Spacer(1,11)])
 def header(t):body.extend([Spacer(1,10),P(t,'h'),Spacer(1,4)])
 def para(t,k='body'):body.extend([P(t,k),Spacer(1,6)])
 def numbered(el):
  for i,v in enumerate(el.findall('li'),1):
   tb=Table([[P(str(i).zfill(2),'num'),P(markup(v))]],colWidths=[27,466]);tb.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),0),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),5)]));body.append(tb)
 def bars(rows,widths,head=True):
  data=[[P(escape(str(c)).replace(' | ','<br/>'),'table') for c in r] for r in rows]
  t=Table(data,colWidths=widths,hAlign='LEFT',repeatRows=int(head))
  rules=[('VALIGN',(0,0),(-1,-1),'TOP'),('LINEBELOW',(0,0),(-1,-1),.4,colors.HexColor(line)),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6)]
  if head:rules.append(('BACKGROUND',(0,0),(-1,0),colors.HexColor(pale)))
  t.setStyle(TableStyle(rules));body.append(t)
 def link(path,text):return '<a color="'+green+'" href="'+base+path+'"><u>'+text+'</u></a>'
 def page(can,doc):
  w,h=A4;can.saveState();can.setFillColor(colors.HexColor(ink));can.rect(0,h-7,w,7,fill=1,stroke=0);can.setFont('DCMBold',9);can.drawString(48,h-37,'DCM  /  AWARDS');can.setFont('DCMBody',9);can.drawRightString(w-48,h-37,'온라인 교회 미술관  ·  운영 매뉴얼');can.setStrokeColor(colors.HexColor(line));can.line(48,43,w-48,43);can.setFont('DCMBody',8);can.setFillColor(colors.HexColor(muted));can.drawString(48,28,f'DCM 어워즈 미술관  /  v{edition}');can.drawRightString(w-48,28,str(doc.page));can.restoreState()
 class ParkMap(Flowable):
  def __init__(self):
   super().__init__();self.width=493;self.height=226
  def draw(self):
   c=self.canv;d=json.loads((INPUTS/'park-v6.json').read_text(encoding='utf-8'));w=self.width;h=self.height
   c.setFillColor(colors.HexColor('#F0F3EC'));c.roundRect(0,0,w,h,6,fill=1,stroke=0)
   c.saveState()
   frame=c.beginPath();frame.roundRect(0,0,w,h,6);c.clipPath(frame,stroke=0,fill=0)
   def point(x,z):return (245+5.50*x,128-3.38*z)
   def path(ps,fill,stroke='#CED7CA',weight=.6,closed=True):
    p=c.beginPath();p.moveTo(*point(*ps[0]))
    for v in ps[1:]:p.lineTo(*point(*v))
    if closed:p.close()
    c.setFillColor(colors.HexColor(fill));c.setStrokeColor(colors.HexColor(stroke));c.setLineWidth(weight);c.drawPath(p,stroke=1,fill=int(closed))
   river=d['river'];path([(x,z+v) for x,z,v in river]+[(x,z-v) for x,z,v in reversed(river)],'#A5C6C7','#98B9BB')
   path(d['trail']+[d['trail'][0]],'#000000','#B1AC8F',6,False);path(d['trail']+[d['trail'][0]],'#000000','#D6D3BC',3.7,False)
   b=d['bounds'];path([(b['left'],b['back']),(b['right'],b['back']),(b['right'],b['front']),(b['left'],b['front'])],'#405147','#405147')
   c.setFillColor(colors.white);c.setFont('DCMBold',9);c.drawCentredString(*point(0,-.7),'DCM 어워즈 홀')
   c.setFont('DCMBody',7);c.setFillColor(colors.HexColor(green));c.drawString(*point(3,10.5),'입구')
   for v in (b for b in d['benches'] if not b.get('indoor')):
    xx,yy=point(v['x'],v['z']);c.setFillColor(colors.HexColor('#A36C45'));c.roundRect(xx-4.5,yy-1,9,2.5,1,fill=1,stroke=0)
   for key,dx,dy,side in [('west',-7,6,'right'),('north',8,7,'left'),('east',8,7,'left')]:
    g=d['gardenPlaces'][key];xx,yy=point(g['x'],g['z']);c.setFillColor(colors.HexColor(green));c.circle(xx,yy,3.4,fill=1,stroke=0);c.setFont('DCMBold',8.8)
    (c.drawRightString if side=='right' else c.drawString)(xx+dx,yy+dy,g['label'])
   if version>=8:
    src="import {uptStage,concertApproach,concertChairs} from './web/venue-layout.js'; console.log(JSON.stringify([uptStage,concertApproach,concertChairs]));"
    stage,entry,chairs=json.loads(subprocess.check_output(['node','--input-type=module','-e',src],cwd=GALLERY))
    path(entry,'#DDCFBE','#C5B391',3,False)
    x,z=stage['x'],stage['z'];wstage,dstage=stage['width'],stage['depth']
    path([(x-dstage/2,z-wstage/2),(x+dstage/2,z-wstage/2),(x+dstage/2,z+wstage/2),(x-dstage/2,z+wstage/2)],'#416758','#416758')
    c.setFillColor(colors.HexColor('#AA794A'))
    for seat in chairs:c.circle(*point(seat['x'],seat['z']),1.1,fill=1,stroke=0)
    xx,yy=point(x+2.4,z-7.5);c.setFont('DCMBold',7.4);c.setFillColor(colors.HexColor(green));c.drawCentredString(xx,yy,'UPT 공연장')
    xx,yy=point(-18,11.1);c.setFillColor(colors.HexColor('#6B7058'));c.roundRect(xx-4,yy-3,8,6,1,fill=1,stroke=0)
    c.setFont('DCMBold',7);c.drawCentredString(xx,yy-11,'감람나무 망대')
   else:
    xx,yy=point(0,-9.05);c.setFillColor(colors.HexColor('#416758'));c.roundRect(xx-12,yy-2,24,4,1,fill=1,stroke=0)
    c.setFont('DCMBold',7);c.drawRightString(xx-15,yy-2,'UPT 공연장')
   xx,yy=point(27.45,-3.15);c.setFillColor(colors.HexColor('#a1c3c1'));c.roundRect(xx-17,yy-17,34,34,2,fill=1,stroke=0)
   c.setFillColor(colors.HexColor(green));c.drawCentredString(xx,yy-3,'9지부의 뜰')
   c.setFillColor(colors.HexColor(muted));c.setFont('DCMBody',8);c.drawString(13,12,'망대여정이정표의 둘레길 · 갈색 막대는 야외 벤치');c.drawRightString(w-13,12,'실제 배치도  /  북쪽이 위')
   c.restoreState()
 def section(key,heading=False):
  el=sections[key]
  if heading:header(txt(el.find('h2')))
  for child in el:
   if child.tag=='p':para(markup(child))
   elif child.tag=='ol':numbered(child)
 def nextPage():body.append(PageBreak())
 title('운영자 로그인과 작품 게시',f'DCM 어워즈 미술관  /  운영 가이드 {edition}')
 para(markup(sections['publish'].find('p')),'lead')
 para(link('/admin','운영실 열기')+'　 ·　'+link('/guide','온라인 매뉴얼')+'　 ·　'+link('/','미술관 열기'))
 header('작품 한 점을 추가하는 순서');numbered(sections['publish'].find('ol'))
 para(markup(sections['publish'].findall('p')[-1]),'tiny')
 header('전시 공간');bars([['장소','전시·편집 범위'],['DCM 어워즈 홀 · 16곳','정면, 동쪽, 서쪽, 입구 안쪽 벽에 작품을 겁니다.'],['둘레길 · 12곳','서쪽·북쪽·동쪽 길을 따라 독립 전시대에 작품을 겁니다.'],['정원 안내판 · 3곳','일정과 행사 안내문을 게시하고 공개 여부를 바꿉니다.']],[122,371]);nextPage()
 title('둘레길 전시와 미니맵','관람 공간')
 para(markup(sections['park'].find('p')));body.extend([ParkMap(),Spacer(1,8)]);header('공원에서 작품과 행사를 여는 방법');numbered(sections['park'].find('ol'));nextPage()
 title('전시장 안 투표와 벤치 묵상','관람 조작  /  세계대 언약 편집')
 section('inworld');section('readings',True);para(link('/admin#readings','세계대 언약 운영실 열기'),'tiny');nextPage()
 title('배경음악과 현장 운영','재생목록  /  접속자')
 section('music');section('visitors',True);nextPage()
 title('투표 회차와 투표권','행사 운영  /  투표 개시')
 para(link('/admin#awards','투표 운영실')+'　 ·　'+link('/awards','관람객 투표·수상'))
 section('voting');nextPage()
 title('공식 수상자 선정과 발표','행사 운영  /  수상자 확정');section('prizes')
 header('동점 처리 예시');bars([['규칙 · 2점 시상','8표 / 5표 / 5표인 경우'],['공동 수상','8표 작품과 5표 두 작품, 총 세 작품을 선정합니다.'],['운영진 심사','8표 작품과 5표 작품 중 한 점을 선정합니다. 동점 심사 사유를 함께 공개합니다.']],[132,361]);nextPage()
 title('공유 전시장 정원과 현장 점검','같은 방 입장  /  실기기 리허설')
 section('capacity')
 header('목표 정원으로 리허설하기')
 bars([['확인할 내용','관찰 방법'],['같은 공간의 인원','운영실의 접속자 수와 두 기기의 관람객 표시를 비교합니다.'],['모바일 조작','입장, 밀집 구간 회전·걷기, 미니맵, 대화와 재접속을 각각 시험합니다.'],['정원 초과','마지막 한 명이 대기하다가 한 사람이 나가면 입장하는지 확인합니다.'],['투표 경로','전시장이 만실일 때 다른 기기에서 투표권으로 접수하고 접수번호를 확인합니다.']],[124,369]);section('network',True);nextPage()
 title('백업·이전과 로컬 리허설','자료 보관  /  복원')
 section('backup');header('미디어 백업과 복원 명령')
 for cmd in sections['backup'].find('pre').text.splitlines():para(escape(cmd),'tiny')
 section('handoff',True);nextPage()
 title('서버 구성과 개장 점검','배포  /  장애 복구')
 section('release');header('공개 주소와 담당별 진입점')
 for path,label in [('/','공개 미술관'),('/awards','관람객 투표·수상'),('/admin#awards','회차와 수상자 선정'),('/admin#readings','세계대 언약 편집'),('/admin#visitors','공유 전시장 정원'),('/guide','온라인 운영 매뉴얼')]:para(link(path,label)+'　 '+base+path,'tiny')
 nextPage()
 title('서버·브라우저 API','개발·운영 인수인계')
 rows=[['경로와 메서드','역할']]
 for row in sections['protocol'].xpath('./table/tbody/tr'):
  td=row.findall('td');rows.append([' | '.join(txt(x) for x in td[0].findall('code')),txt(td[1])])
 bars(rows,[213,280]);para(markup(sections['protocol'].find('p')),'tiny')

 nextPage()
 title('UPT 공연장의 음악 바꾸기','공연장 관람  /  찬양 음원 운영')
 picture=GALLERY.parent/'docs/images'/('upt-west-stage.jpg' if version>=8 else 'upt-stage.png')
 stage_image=Image(str(picture),width=382 if version>=8 else 398,height=238.75 if version>=8 else 224)
 body.extend([stage_image,Spacer(1,8)])
 section('concert')
 para(link('/?visit=upt','UPT 공연장 입장')+'　 ·　'+link('/admin#concert','공연장 음악 편집'))
 nextPage()
 title('9지부의 뜰과 소식 게시판','지도 위에서 소식 읽기  /  지부별 운영')
 body.extend([Image(str(GALLERY/'web/assets/district-map.webp'),width=160,height=232),Spacer(1,7)])
 section('districts')
 para(link('/?visit=districts','9지부의 뜰 입장')+'　 ·　'+link('/admin#districts','9지부 소식 편집'))

 if version>=9:
  nextPage()
  title('닉네임과 전체 채팅 운영','관람객 입장  /  행사 진행')
  section('social')
  para(link('/admin#nicknames','랜덤 닉네임 편집')+'　 ·　'+link('/admin#visitors','접속자와 전체 채팅 관리'))

 doc=SimpleDocTemplate(str(out),pagesize=A4,leftMargin=49,rightMargin=49,topMargin=63,bottomMargin=54,title='DCM 어워즈 미술관 운영 매뉴얼',author='DCM 어워즈 미술관',invariant=1)
 doc.build(body,onFirstPage=page,onLaterPages=page)
 print(out)
