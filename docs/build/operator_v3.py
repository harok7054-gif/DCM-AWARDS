from pathlib import Path
from settings import GALLERY, INPUTS, OUTPUT, font_dir
from xml.sax.saxutils import escape
import json,re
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
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle,PageBreak,Flowable,KeepTogether

tree=html.fromstring((INPUTS / 'guide-v3.html').read_text(encoding='utf-8'))
base='https://dcm-winter-gallery.jk-park-3802.chatgpt.site'
out=OUTPUT / 'DCM_Gallery_Operator_Guide_v3_KO.pdf'
sections={v.get('id'):v for v in tree.xpath('//main/section')}
def txt(n):return ' '.join(n.text_content().split())
ink='#263B30';muted='#56685D';green='#315B46';tan='#99683A';line='#CBD4C8';pale='#EBF1E8'
extra='운영실 열기 사용 설명서 전시와 공원 실제 배치도 관람과 게시 순서 미술관 운영실 전시관 입구 강가 둘레길 쉼터 북쪽이라 서쪽 동쪽 산책로 공원 벤치 강 물가 근처에서 앞쪽으로 이동하면서 점프한 뒤 좌판에 섭니다. 자료 보관 행사 종료 및 인수인계 전시 작품 교체 관람객 위치 조회 편집 이력 복원 캠페인 실제 연결 조건 업무 선택 온라인 교회 운영실 메뉴 할 수 있는 일 운영 시각 주소 공간 체험 직접 연결 HTTPS 참고'
chars=set((INPUTS/'park-v3-v5.json').read_text(encoding='utf-8')+txt(tree)+extra+base+Path(__file__).read_text(encoding='utf-8') +'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz /·×→–—.%{}()-:,+[]#?')
# Convert only the printed Korean/Latin glyphs to embedded TrueType contours.
for bold,name in [(False,'DCMBody'),(True,'DCMBold')]:
 src=FT(font_dir / ('NotoSansCJK-'+('Bold' if bold else 'Regular')+'.ttc'),fontNumber=1)
 cmap=src.getBestCmap();gs=src.getGlyphSet();units=src['head'].unitsPerEm
 chars2=sorted(ord(c) for c in chars if ord(c) in cmap)
 order=['.notdef']+['u%05X'%c for c in chars2];glyphs={};metrics={}
 for new,old in [('.notdef','.notdef')]+[(('u%05X'%c),cmap[c]) for c in chars2]:
  pen=TTGlyphPen(None);gs[old].draw(Cu2QuPen(pen,1.0,reverse_direction=True));glyphs[new]=pen.glyph();metrics[new]=src['hmtx'][old]
 fb=FontBuilder(units,isTTF=True);fb.setupGlyphOrder(order);fb.setupCharacterMap({c:'u%05X'%c for c in chars2});fb.setupGlyf(glyphs);fb.setupHorizontalMetrics(metrics);fb.setupHorizontalHeader(ascent=950,descent=-240)
 fb.setupNameTable({'familyName':name,'styleName':'Regular','psName':name,'fullName':name});fb.setupOS2(sTypoAscender=950,sTypoDescender=-240,usWinAscent=1100,usWinDescent=300);fb.setupPost();fb.setupMaxp();f=OUTPUT/(name+'-v3.ttf');fb.save(f);pdfmetrics.registerFont(TTFont(name,str(f)))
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
 w,h=A4;can.saveState();can.setFillColor(colors.HexColor(ink));can.rect(0,h-7,w,7,fill=1,stroke=0);can.setFont('DCMBold',9);can.drawString(48,h-37,'DCM  /  AWARDS');can.setFont('DCMBody',9);can.drawRightString(w-48,h-37,'온라인 교회 미술관  ·  운영 매뉴얼');can.setStrokeColor(colors.HexColor(line));can.line(48,43,w-48,43);can.setFont('DCMBody',8);can.setFillColor(colors.HexColor(muted));can.drawString(48,28,'DCM 어워즈 미술관  /  v3.0');can.drawRightString(w-48,28,str(doc.page)+' / 4');can.restoreState()
class ParkMap(Flowable):
 def __init__(self):
  super().__init__();self.width=493;self.height=226
 def draw(self):
  c=self.canv;d=json.loads((INPUTS/'park-v3-v5.json').read_text(encoding='utf-8'));w=self.width;h=self.height
  c.setFillColor(colors.HexColor('#F0F3EC'));c.roundRect(0,0,w,h,6,fill=1,stroke=0)
  def point(x,z):return (232+4.12*x,95-2.86*z)
  def path(ps,fill,stroke='#CED7CA',weight=.6,closed=True):
   p=c.beginPath();p.moveTo(*point(*ps[0]))
   for v in ps[1:]:p.lineTo(*point(*v))
   if closed:p.close()
   c.setFillColor(colors.HexColor(fill));c.setStrokeColor(colors.HexColor(stroke));c.setLineWidth(weight);c.drawPath(p,stroke=1,fill=int(closed))
  river=d['river'];path([(x,z+v) for x,z,v in river]+[(x,z-v) for x,z,v in reversed(river)],'#A5C6C7','#98B9BB')
  path(d['trail']+[d['trail'][0]],'#000000','#B1AC8F',6,False);path(d['trail']+[d['trail'][0]],'#000000','#D6D3BC',3.7,False)
  b=d['bounds'];path([(b['left'],b['back']),(b['right'],b['back']),(b['right'],b['front']),(b['left'],b['front'])],'#405147','#405147')
  c.setFillColor(colors.white);c.setFont('DCMBold',9);c.drawCentredString(*point(0,-.7),'전시관')
  c.setFont('DCMBody',7);c.setFillColor(colors.HexColor(green));c.drawString(*point(3,10.5),'입구')
  for v in d['benches'][1:]:
   xx,yy=point(v['x'],v['z']);c.setFillColor(colors.HexColor('#A36C45'));c.roundRect(xx-4.5,yy-1,9,2.5,1,fill=1,stroke=0)
  for key,dx,dy,side in [('west',-7,6,'right'),('north',8,7,'left'),('east',8,7,'left')]:
   g=d['gardenPlaces'][key];xx,yy=point(g['x'],g['z']);c.setFillColor(colors.HexColor(green));c.circle(xx,yy,3.4,fill=1,stroke=0);c.setFont('DCMBold',8.8)
   (c.drawRightString if side=='right' else c.drawString)(xx+dx,yy+dy,g['label'])
  c.setFillColor(colors.HexColor(muted));c.setFont('DCMBody',8);c.drawString(13,12,'둘레길 · 갈색 막대는 벤치');c.drawRightString(w-13,12,'실제 배치도  /  북쪽이 위')
title('전시와 공원 운영','DCM 어워즈 미술관')
para(markup(sections['publish'].find('p')),'lead');para(link('/admin','운영실 열기')+'　 ·　'+link('/guide','온라인 매뉴얼')+'　 ·　'+link('/','미술관 열기'))
header('전시 작품 게시');numbered(sections['publish'].find('ol'))
header('운영실 메뉴');bars([['메뉴','할 수 있는 일'],['전시 작품','작품 이름·설명·분류·이미지를 교체합니다.'],['둘레길·공원','세 쉼터의 조경과 전시·행사 안내를 편집합니다.'],['접속자','관람객 위치를 확인하고 채팅과 접속을 관리합니다.'],['백업·이력','게시 버전을 백업하고 최근 운영 작업을 조회합니다.']],[115,378]);body.append(PageBreak())
title('뒤뜰 둘레길과 행사 운영','공간과 콘텐츠')
para(markup(sections['park'].find('p')));body.extend([ParkMap(),Spacer(1,9)]);header('현장 안내 공개');numbered(sections['park'].find('ol'));body.append(PageBreak())
title('접속자 관리와 연결 진단','관람 중 운영')
for i,el in enumerate(sections['visitors'].findall('p')):
 if i==1:header('게시 데이터 보관과 복원')
 para(markup(el))
header('연결 상태 읽기')
for el in sections['network'].findall('p'):para(markup(el))
body.append(PageBreak());title('서버·브라우저 운영 프로토콜','데이터와 인수인계')
rows=[['경로와 메서드','용도']]; 
for row in sections['protocol'].xpath('./table/tbody/tr'):
 td=row.findall('td');rows.append([' | '.join(txt(x) for x in td[0].findall('code')),txt(td[1])])
bars(rows,[180,313]);body.append(Spacer(1,8));para(markup(sections['protocol'].find('p')),'tiny')
header('로컬 실행과 운영 인수인계')
for el in sections['handoff'].findall('p'):para(markup(el))
doc=SimpleDocTemplate(str(out),pagesize=A4,leftMargin=49,rightMargin=49,topMargin=63,bottomMargin=54,title='DCM 어워즈 미술관 운영 매뉴얼',author='DCM 어워즈 미술관')
doc.build(body,onFirstPage=page,onLaterPages=page)
print(out)
