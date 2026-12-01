// Stage-local +Z faces the audience. Place the whole assembly using {x,z,yaw} in metres.
const X = [1,0,0], Y = [0,1,0];
const deck = .42;
const tau = Math.PI*2;
const hexCache = new Map();
export const uptPerformers = [
  {id:'tenor', gender:'male', x:-3.00, z:-.06, yaw:.13, size:1.02, coat:'d1a34d', trim:'f1d8a1', skin:'e6b591', hair:'533932', style:'quiff', face:'glasses', hand:-1},
  {id:'alto', gender:'female', x:-1.55, z:.045, yaw:.065, size:.99, coat:'b96256', trim:'f1ce9a', skin:'edbc9d', hair:'654136', style:'long', face:'closed', hand:-1},
  {id:'leader', gender:'male', x:0, z:.19, yaw:0, size:1.09, coat:'3e7472', trim:'e3ba70', skin:'e9b898', hair:'493835', style:'part', face:'bright', instrument:'guitar'},
  {id:'soprano', gender:'female', x:1.55, z:.045, yaw:-.065, size:1.015, coat:'8e6f99', trim:'eac9a0', skin:'d9a587', hair:'433735', style:'bun', face:'bright', hand:1},
  {id:'baritone', gender:'male', x:3.00, z:-.06, yaw:-.13, size:1.04, coat:'638999', trim:'e4d6ad', skin:'dba682', hair:'664838', style:'cap', face:'closed', hand:1}
];

function rgb(hex){
  if(!hexCache.has(hex)) hexCache.set(hex,[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255));
  return hexCache.get(hex);
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const length=Math.hypot(...a);return a.map(n=>n/length);};
const addScaled=(a,b,k)=>a.map((v,i)=>v+b[i]*k);
const rotate=(v,s,c)=>[c*v[0]+s*v[2],v[1],-s*v[0]+c*v[2]];
const octagon=[[-.62,1],[.62,1],[1,.54],[1,-.54],[.62,-1],[-.62,-1],[-1,-.54],[-1,.54]];

function polygon(faces, vertices, color, material='plain', lit=true){
  const pts=vertices.length===3?[...vertices,vertices[2]]:vertices;
  const norm=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
  const c=[0,1,2].map(axis=>pts.reduce((total,p)=>total+p[axis],0)/4);
  const light = lit ? .82 + .18*Math.max(0,.56*norm[2]+.79*norm[1]-.25*norm[0]) : 1;
  const tint=rgb(color).map(v=>v*light);
  faces.push({c,norm,pts,mat:material,rep:[1,1],tint,twoSided:false,w:Math.max(.02,Math.hypot(...sub(pts[1],pts[0]))),outdoor:true});
}

// Prisms share a flat front for painted facial details. The bevels remain visible in both renderers.
function figure(faces, x=0, y=0, z=0, yaw=0, size=1){
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const world=([a,b,d])=>[x+size*(c*a+s*d),y+size*b,z+size*(c*d-s*a)];
  function quad(points,color,mat='plain',lit=true){polygon(faces,points.map(world),color,mat,lit);}
  // Group adjacent triangles on each convex cap so the fallback draws fewer surfaces.
  function cap(rim,color){
    for(let i=1;i<rim.length-1;i+=2)quad([rim[0],...rim.slice(i,i+3)],color);
  }
  function loft(cx,cz,levels,color){
    const rings=levels.map(([h,w,d])=>octagon.map(([u,v])=>[cx+u*w,h,cz+v*d]));
    for(let k=1;k<rings.length;k++){
      const before=rings[k-1],now=rings[k];
      for(let i=0;i<8;i++){const j=(i+1)%8;quad([before[i],before[j],now[j],now[i]],color);}
    }
    cap(rings.at(-1),color);
  }
  function box(cx,cy,cz,w,h,d,color){
    const x0=cx-w/2,x1=cx+w/2,y0=cy-h/2,y1=cy+h/2,z0=cz-d/2,z1=cz+d/2;
    const a=[x0,y0,z1],b=[x1,y0,z1],c=[x1,y1,z1],e=[x0,y1,z1];
    const f=[x0,y0,z0],g=[x1,y0,z0],j=[x1,y1,z0],k=[x0,y1,z0];
    for(const vs of [[a,b,c,e],[g,f,k,j],[b,g,j,c],[f,a,e,k],[e,c,j,k],[f,g,b,a]])quad(vs,color);
  }
  function rod(a,b,r1,r2,color,sides=6){
    const axis=unit(sub(b,a)),right=unit(cross(Math.abs(axis[1])>.9?X:Y,axis)),up=cross(axis,right);
    const rim=(p,r)=>Array.from({length:sides},(_,i)=>{
      const t=tau*i/sides;return addScaled(addScaled(p,right,r*Math.cos(t)),up,r*Math.sin(t));});
    const start=rim(a,r1),end=rim(b,r2);
    for(let i=0;i<sides;i++){const j=(i+1)%sides;quad([start[i],start[j],end[j],end[i]],color);}
    // The near end is overlapped by the adjoining sleeve or stand. Cap the free end.
    cap(end,color);
  }
  function oval(cx,cy,cz,rx,ry,color,tilt=0){
    const cs=Math.cos(tilt),sn=Math.sin(tilt),ring=[];
    for(let i=0;i<10;i++){
      const t=tau*i/10,u=rx*Math.cos(t),v=ry*Math.sin(t);
      ring.push([cx+cs*u-sn*v,cy+sn*u+cs*v,cz]);
    }
    cap(ring,color);
  }
  return {loft,box,rod,oval,quad};
}

function hairAndFace(p,a){
  const hair=a.hair;
  if(a.style==='long'){
    p.loft(0,-.09,[[.77,.241,.164],[.84,.302,.197],[1.42,.302,.20]],hair);
    for(const side of [-1,1])p.loft(side*.257,.054,[[.78,.055,.095],[.90,.083,.104],[1.39,.083,.127]],hair);
  }
  p.loft(0,0,[[.978,.17,.15],[1.066,.286,.221],[1.385,.305,.228],[1.50,.246,.197]],a.skin);
  // Broad cheeks, delicate singing mouths, brows and highlights are individual painted materials.
  p.quad([[-.220,1.030,.232],[.220,1.030,.232],[.220,1.420,.232],[-.220,1.420,.232]],'ffffff','uptFace'+a.face,false);
  p.loft(0,-.008,[[1.383,.303,.226],[1.495,.317,.244],[1.565,.236,.195],[1.590,.135,.12]],hair);
  for(const side of [-1,1])p.box(side*.277,1.339,.085,.060,.157,.14,hair);
  // A swept fringe, carved as separate locks, avoids covering the eyebrows.
  for(const [u,w,dip] of [[-.127,.174,.091],[.017,.154,.044],[.151,.125,.070]]){
    const shift=a.style==='part'?.034:0;
    p.quad([[u-w/2+shift,1.495,.246],[u-w*.28+shift,1.443-dip,.246],[u+w/2+shift,1.458,.246],[u+w/2+shift,1.495,.246]],hair);
  }
  if(a.style==='cap'){
    p.loft(0,-.012,[[1.443,.314,.258],[1.509,.326,.260],[1.595,.277,.224],[1.633,.191,.155]],'47717d');
    p.loft(0,-.010,[[1.436,.315,.256],[1.483,.328,.265]],'decda4');
    p.loft(.035,-.041,[[1.630,.055,.05],[1.683,.078,.065],[1.733,.04,.04]],'deb275');
  } else if(a.style==='bun'){
    p.loft(.133,-.106,[[1.50,.130,.111],[1.618,.159,.136],[1.701,.118,.105],[1.730,.065,.060]],hair);
    p.loft(.137,-.087,[[1.526,.141,.121],[1.56,.145,.123]],a.trim);
    p.oval(.224,1.487,.218,.046,.024,a.trim,.5);
  } else if(a.style==='quiff'||a.style==='part'){
    p.loft(-.101,-.025,[[1.518,.176,.170],[1.603,.151,.140],[1.642,.082,.075]],hair);
  } else if(a.style==='long'){
    p.oval(-.227,1.47,.219,.083,.037,a.trim,-.45);
    p.oval(-.164,1.47,.231,.062,.031,a.trim,.46);
  }
}
function hand(p,pos,color,r=.079){
  const [x,y,z]=pos;
  p.loft(x,z,[[y-r*.83,r*.68,r*.66],[y-r*.36,r,r*.92],[y+r*.47,r*.93,r*.88],[y+r*.87,r*.60,r*.59]],color);
}
function sleeve(p,shoulder,elbow,wrist,a){
  p.rod(shoulder,elbow,.103,.084,a.coat,5);
  p.rod(elbow,wrist,.089,.064,a.coat,5);
  hand(p,wrist,a.skin,.068);
}
function clothes(p,a){
  for(const side of [-1,1]){
    p.box(side*.128,.244,-.010,.157,.323,.168,'414951');
    p.loft(side*.128,.030,[[.006,.108,.146],[.057,.114,.153],[.128,.101,.127]],'59443e');
  }
  p.loft(0,0,[[.348,.238,.156],[.406,.267,.172],[.805,.241,.154],[.919,.199,.138]],a.coat);
  p.loft(0,.001,[[.370,.250,.161],[.401,.269,.176]],a.trim);
  p.loft(0,.010,[[.893,.179,.137],[.966,.180,.144],[.986,.144,.114]],a.trim);
  p.quad([[-.081,.936,.159],[-.024,.924,.162],[-.026,.760,.175],[-.111,.786,.175]].reverse(),a.trim);
  if(a.id!=='leader'){
    for(const y of [.52,.65,.76])p.oval(.026,y,.170,.017,.017,'ecce90');
  }
}
function microphone(p,a){
  const side=a.instrument?-1:-a.hand;
  const x=side*(a.instrument?.64:.47);
  p.loft(x,.41,[[.014,.135,.095],[.036,.122,.090],[.054,.063,.055]],'395154');
  p.rod([x,.043,.41],[x,1.03,.39],.018,.015,'6a7774',5);
  p.rod([x,1.012,.39],[side*.206,1.158,.329],.020,.015,'65706d',5);
  p.rod([side*.23,1.148,.343],[side*.132,1.187,.317],.030,.042,'374448',6);
  p.rod([side*.142,1.182,.317],[side*.102,1.193,.313],.046,.039,'9caaa3',6);
}

function guitar(p){
  // The acoustic body follows its changing upper bout, waist and broad lower bout.
  const uk=.438,vk=.899,px=-.080,py=.755;
  const pt=(u,v,z)=>[px+u*uk+v*vk,py-u*vk+v*uk,z];
  const profile=[[-.338,.050],[-.304,.137],[-.239,.203],[-.137,.224],[-.063,.204],[.008,.148],[.064,.123],[.117,.131],[.177,.165],[.220,.151],[.269,.097],[.288,.038]];
  function faceStrip(u0,v0,u1,v1,z,color){p.quad([pt(u0,v0,z),pt(u1,v0,z),pt(u1,v1,z),pt(u0,v1,z)],color);}
  for(let i=1;i<profile.length;i++){
    const [v0,w0]=profile[i-1],[v1,w1]=profile[i];
    p.quad([pt(-w0,v0,.383),pt(w0,v0,.383),pt(w1,v1,.383),pt(-w1,v1,.383)],'efbd72');
    p.quad([pt(-w0*.955,v0*.98,.386),pt(w0*.955,v0*.98,.386),pt(w1*.955,v1*.98,.386),pt(-w1*.955,v1*.98,.386)],'ce904b');
    for(const side of [-1,1]){
      const wall=[pt(w0*side,v0,.273),pt(w1*side,v1,.273),pt(w1*side,v1,.383),pt(w0*side,v0,.383)];
      p.quad(side===1?wall:wall.reverse(),'804d36');
    }
  }
  for(const [r,z,col] of [[.079,.388,'edc98f'],[.066,.390,'68452f'],[.056,.392,'342f29']]){
    const q=pt(0,.073,z);p.oval(q[0],q[1],z,r,r,col);
  }
  faceStrip(-.055,.202,.055,.666,.394,'684430');
  faceStrip(-.040,.195,.040,.667,.398,'49392f');
  faceStrip(-.063,.645,.062,.773,.401,'aa7142');
  for(const v of [.326,.374,.426,.485,.55,.615])faceStrip(-.040,v,.040,v+.005,.400,'d1aa75');
  faceStrip(-.085,-.168,.085,-.128,.395,'543e31');
  for(let i=0;i<6;i++){
    const u=(i-2.5)*.0105;
    faceStrip(u-.00165,-.154,u+.00165,.708,.405,i<3?'eed29f':'e8d9bd');
    const key=pt((i%2?1:-1)*.075,.665+Math.floor(i/2)*.042,.399);
    p.oval(key[0],key[1],key[2],.020,.015,'ede1c9');
  }
  p.quad([[-.23,.912,.151],[-.181,.932,.151],[.131,.485,.185],[.079,.467,.185]].reverse(),'805238');
}
function performer(faces,a){
  const p=figure(faces,a.x,deck,a.z,a.yaw,a.size);
  clothes(p,a);hairAndFace(p,a);
  if(a.instrument){
    // The fretting hand wraps the neck; the strumming forearm is drawn with the performance geometry.
    p.rod([-.224,.844,.013],[-.355,.815,.247],.111,.087,a.coat,6);
    sleeve(p,[.224,.85,.01],[.362,.785,.134],[.375,.990,.352],a);
    guitar(p);p.oval(.368,.987,.411,.039,.024,a.skin,-.07);
  }else{
    const s=a.hand;
    const raised=a.id==='tenor'||a.id==='soprano';
    sleeve(p,[s*.221,.832,.006],[s*.381,.809,.045],raised?[s*.465,1.106,.102]:[s*.282,.928,.232],a);
    sleeve(p,[-s*.218,.823,.001],[-s*.326,.658,.051],[-s*.273,.818,.220],a);
  }
  microphone(p,a);
}
function placeNewFaces(faces,start,stage){
  const s=Math.sin(stage.yaw||0),c=Math.cos(stage.yaw||0);
  const point=v=>{const p=rotate(v,s,c);return [p[0]+stage.x,p[1]+(stage.y||0),p[2]+stage.z];};
  for(let i=start;i<faces.length;i++){
    const f=faces[i];f.c=point(f.c);f.pts=f.pts.map(point);f.norm=rotate(f.norm,s,c);
    if(f.u)f.u=rotate(f.u,s,c);if(f.v)f.v=rotate(f.v,s,c);
    f.outdoor=true;
  }
}

export function buildUptStage(faces,panel,box,materials,stage){
  const first=faces.length;
  materials.uptMarquee='assets/upt-marquee.webp';
  for(const face of ['bright','closed','glasses']) materials['uptFace'+face]='assets/upt-face-'+face+'.webp';
  // Split the fascia and deck so the grain runs across the proscenium.
  box([0,.175,0],8.78,.44,2.33,'benchwood','ad8c6d');
  box([0,deck-.027,0],8.84,.054,2.35,'oak','d8bd95',[5,2]);
  box([0,.325,1.164],8.75,.035,.028,'plain','e7c68c');
  for(const x of [-3.77,-1.9,0,1.9,3.77])box([x,.166,1.166],.026,.255,.018,'plain','755d4c');
  box([0,1.69,-1.055],8.45,2.55,.16,'plain','294846');
  box([0,1.76,-.958],6.6,2.36,.050,'plain','355652');
  for(const side of [-1,1]){
    box([side*4.14,1.63,-.88],.16,2.68,.28,'benchwood','d4b184');
    for(let i=0;i<4;i++){
      const x=side*(3.33+i*.168),h=2.36-i*.20;
      box([x,.46+h/2,-.939],.062,h,.075,'benchwood',i%2?'b19364':'c6ab7f');
    }
    box([side*3.97,.735,.57],.45,.64,.38,'plain','344444');
    const speaker=figure(faces,side*3.97,.735,.767);
    speaker.oval(0,-.064,.006,.143,.145,'53625e');speaker.oval(0,-.062,.010,.079,.08,'3a4a48');
    speaker.oval(0,.164,.006,.052,.051,'b09c75');
  }
  box([0,2.969,-.70],8.80,.15,.94,'benchwood','a88965');
  box([0,3.066,-.70],8.84,.049,.98,'snow','f3f1e8');
  for(const x of [-3.05,-1.61,0,1.61,3.05]){
    box([x,2.86,-.285],.22,.09,.17,'plain','827351');
    panel([x,2.81,-.273],X,[0,.27,-.963],.18,.14,'plain','ffe8af',[1,1],true);
  }
  box([0,2.54,-.902],3.74,.73,.10,'plain','b99b69');
  panel([0,2.54,-.845],X,Y,3.66,.68,'uptMarquee');
  if(stage.target)faces.at(-1).target=stage.target;
  for(const a of uptPerformers)performer(faces,a);
  placeNewFaces(faces,first,stage);
}

export function uptPerformanceVisible(stage,camera){
  const dx=stage.x-camera.x,dz=stage.z-camera.z,s=Math.sin(stage.yaw||0),c=Math.cos(stage.yaw||0);
  return dx*dx+dz*dz<18*18 && dx*s+dz*c<1.5 && dx*Math.sin(camera.yaw)-dz*Math.cos(camera.yaw)>-2.2;
}
function note(p,x,y,z,scale,paired,tilt,color){
  const cs=Math.cos(tilt),sn=Math.sin(tilt);
  const point=(u,v)=>[x+scale*(u*cs-v*sn),y+scale*(u*sn+v*cs),z];
  const fill=(points)=>p.quad(points.map(([u,v])=>point(u,v)),color,'plain',false);
  const head=(u,v)=>{const q=point(u,v);p.oval(q[0],q[1],z,.084*scale,.053*scale,color,tilt+.30);};
  head(0,0);fill([[.049,.004],[.076,.015],[.076,.293],[.049,.282]]);
  if(paired){
    head(.175,.046);fill([[.224,.049],[.25,.060],[.25,.336],[.224,.323]]);
    fill([[.049,.235],[.25,.282],[.25,.336],[.049,.290]]);
  }else fill([[.070,.213],[.151,.152],[.121,.252],[.069,.295]]);
}
export function drawUptPerformance(faces,stage,timeMs,camera,reducedMotion=false){
  if(camera&&!uptPerformanceVisible(stage,camera))return;
  const start=faces.length,beat=reducedMotion?0:Math.sin(timeMs*.008);
  const a=uptPerformers[2],p=figure(faces,a.x,deck,a.z,a.yaw,a.size);
  const wrist=[-.093+.038*beat,.779-.059*beat,.419];
  p.rod([-.352,.816,.247],wrist,.084,.056,a.coat,6);hand(p,wrist,a.skin,.071);
  const paint=figure(faces);
  for(const [i,singer] of uptPerformers.entries()){
    const progress=reducedMotion?.43:((timeMs/2520+i*.371)%1+1)%1;
    const fade=Math.sin(Math.PI*progress);if(fade<.08)continue;
    const dir=i%2===0?-1:1, x=singer.x+dir*(.37+.36*progress)+.075*Math.sin(progress*tau+i);
    const y=deck+singer.size*1.59+.13+.60*progress;
    note(paint,x,y,singer.z+.09,(.57+.35*fade)*fade,i===1||i===3,dir*(.08+.13*Math.sin(tau*progress)),['f4cc79','d5eada','f6d68d','e0d4f0','eac483'][i]);
  }
  placeNewFaces(faces,start,stage);
}
