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

function polygon(faces, vertices, color, material='plain', lit=true, twoSided=false){
  const pts=vertices.length===3?[...vertices,vertices[2]]:vertices;
  const norm=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
  const c=[0,1,2].map(axis=>pts.reduce((total,p)=>total+p[axis],0)/4);
  const light = lit ? .82 + .18*Math.max(0,.56*norm[2]+.79*norm[1]-.25*norm[0]) : 1;
  const tint=rgb(color).map(v=>v*light);
  faces.push({c,norm,pts,mat:material,rep:[1,1],tint,twoSided,w:Math.max(.02,Math.hypot(...sub(pts[1],pts[0]))),outdoor:true});
}

// Prisms share a flat front for painted facial details. The bevels remain visible in both renderers.
function figure(faces, x=0, y=0, z=0, yaw=0, size=1){
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const world=([a,b,d])=>[x+size*(c*a+s*d),y+size*b,z+size*(c*d-s*a)];
  function quad(points,color,mat='plain',lit=true,twoSided=false){
    polygon(faces,points.map(world),color,mat,lit,twoSided);
  }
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

// Each wall section uses a physically sized crop of one small running-bond texture.
// Its UV never exceeds one, including in the renderer's clamp-to-edge texture mode.
function masonryBlock(panel,x,z,width,depth,bottom,top){
  const height=top-bottom,mid=(top+bottom)/2;
  const wall=(center,u,span,tint)=>{
    const divisions=Math.ceil(span/2.20001),length=span/divisions;
    for(let i=0;i<divisions;i++){
      const offset=(i+.5)*length-span/2;
      panel(addScaled(center,u,offset),u,Y,length,height,'uptMasonry',tint,[length/2.20,height/1.10]);
    }
  };
  wall([x,mid,z+depth/2],X,width,'fff9ef');
  wall([x,mid,z-depth/2],[-1,0,0],width,'d9d6d1');
  wall([x+width/2,mid,z],[0,0,-1],depth,'e9e3dd');
  wall([x-width/2,mid,z],[0,0,1],depth,'e1ded7');
}

function fabricCanopy(p){
  // The perimeter lifts at its tie points. Two interior peaks and a low waist
  // give the small shelter the profile of a tensioned membrane, even from its sides.
  // Each entry gives x, back eave height, ridge height, front eave height, ridge z.
  const stations=[
    [-4.53,3.52,3.66,3.59,-.38],[-3.50,3.36,3.65,3.34,-.47],
    [-2.36,3.40,3.97,3.23,-.38],[-1.32,3.45,4.30,3.23,-.27],
    [-.30,3.38,3.79,3.30,-.33],[.78,3.32,3.60,3.35,-.47],
    [2.00,3.37,3.82,3.37,-.47],[3.05,3.53,4.03,3.50,-.40],
    [4.53,3.56,3.72,3.73,-.38]
  ];
  const bands=stations.map(([x,back,ridge,front,spine])=>{
    const end=Math.abs(x)/4.53;
    return [[x,back,-1.20+.12*(1-end)],[x,ridge,spine],[x,front,.99+.26*end*end]];
  });
  const lower=point=>[point[0],point[1]-.041,point[2]];
  const backCloth=['e3ebe9','eaf0ed','e4eae9','e1eae7','e7efec','e3eae7','e8ede9','e2ebe8'];
  const frontCloth=['ecf0e9','f1f2eb','f4f3eb','edf1e9','e9eee7','edf0ea','f1f2e9','edf0e9'];
  function seam(a,b){
    const dx=b[0]-a[0],dz=b[2]-a[2],width=.012/Math.hypot(dx,dz);
    const edge=(v,side)=>[v[0]-side*dz*width,v[1]+.009,v[2]+side*dx*width];
    p.quad([edge(a,1),edge(b,1),edge(b,-1),edge(a,-1)],'c3cdc7','plain',false);
  }
  for(let i=0;i<bands.length-1;i++){
    const a=bands[i],b=bands[i+1];
    for(let j=0;j<2;j++){
      const upper=[a[j+1],b[j+1],b[j],a[j]];
      // The two triangles follow different slopes around a peak and catch different light.
      const cloth=(j?frontCloth:backCloth)[i];
      for(const corners of [[0,1,2],[0,2,3]]){
        const triangle=corners.map(k=>upper[k]);
        p.quad(triangle,cloth,'plain',true,true);
        p.quad(triangle.map(lower).reverse(),j?'d8dfd9':'d4ddd8','plain',false,true);
      }
    }
    seam(a[1],b[1]);
    p.quad([lower(a[2]),lower(b[2]),b[2],a[2]],'e3e7df');
    p.quad([lower(b[0]),lower(a[0]),a[0],b[0]],'cbd2d0');
  }
  for(const end of [0,bands.length-1]){
    for(let j=0;j<2;j++){
      const a=bands[end][j],b=bands[end][j+1],edge=[lower(a),lower(b),b,a];
      p.quad(end===0?edge:[...edge].reverse(),'d5dbd8');
    }
  }
  // The light gauge ribs run under the light fabric and meet the rear steel yokes.
  for(const i of [0,3,5,7,8]){
    const row=bands[i].map(([x,y,z])=>[x,y-.064,z]);
    p.rod(row[0],row[1],.028,.028,'8e9a98',5);
    p.rod(row[1],row[2],.026,.026,'919d9b',5);
    if(i>0&&i<8){
      seam(bands[i][0],bands[i][1]);
      seam(bands[i][1],bands[i][2]);
    }
  }
}

export function buildUptStage(faces,panel,box,materials,stage){
  const first=faces.length;
  materials.uptMarquee='assets/upt-marquee.webp';
  materials.uptMasonry='assets/upt-masonry.webp';
  for(const face of ['bright','closed','glasses']) materials['uptFace'+face]='assets/upt-face-'+face+'.webp';
  const frame=figure(faces);
  // The low clay plinth and its thin limestone coping stay within the original platform.
  masonryBlock(panel,0,0,8.79,2.30,-.053,.344);
  box([0,.347,0],8.82,.046,2.32,'plain','c5ba9f');
  box([0,deck-.030,0],8.84,.060,2.35,'oak','e7d1aa',[4,1]);
  for(const x of [-3.47,-1.74,1.74,3.47]){
    panel([x,.246,1.152],X,Y,.162,.051,'plain','544e46');
    panel([x,.247,1.156],X,Y,.124,.024,'plain','edd4a1');
  }

  // Only the small piers and the shoulders of the stage are brick. Visitors see
  // the park through the pavilion from each of the twenty audience positions.
  for(const side of [-1,1]){
    const x=side*3.98;
    masonryBlock(panel,x,-.71,.64,.64,deck,1.235);
    box([x,1.255,-.71],.69,.061,.69,'plain','c9c6b8');
    box([x,1.289,-.71],.60,.017,.59,'snow','f1eee2');
    box([x,1.320,-.71],.225,.060,.21,'plain','77817d');
    const root=[x,1.324,-.71];
    frame.rod(root,[side*4.40,3.50,-1.085],.074,.056,'748280',7);
    frame.rod(root,[side*4.47,3.50,1.13],.081,.061,'687776',7);
    frame.rod([side*4.18,2.39,.19],[side*4.29,3.40,-.75],.036,.031,'98a39c',5);
    box([side*3.94,deck+.259,.55],.42,.51,.34,'plain','39474a');
    const speaker=figure(faces,side*3.94,deck+.267,.726);
    speaker.oval(0,-.044,.005,.139,.140,'5d6968');
    speaker.oval(0,-.044,.009,.084,.083,'39474a');
    speaker.oval(0,.144,.006,.043,.043,'aa9c7e');
  }
  for(const [x,high] of [[-1.32,4.25],[3.05,3.96]]){
    frame.rod([x,deck,-1.096],[x,high,-.41],.044,.030,'7d8984',5);
  }
  fabricCanopy(frame);
  box([0,3.32,-.55],8.29,.080,.085,'plain','72807c');
  for(const x of [-3.08,-1.62,0,1.62,3.08]){
    box([x,3.237,-.52],.061,.092,.073,'plain','746f64');
    frame.rod([x,3.21,-.535],[x,3.076,-.365],.083,.116,'4e5856',7);
    frame.rod([x,3.080,-.370],[x,3.062,-.349],.095,.090,'ffecc3',7);
  }
  // Suspend the legible heritage plaque while preserving open sightlines behind the group.
  for(const x of [-1.40,1.40])box([x,3.143,-.60],.033,.330,.035,'plain','7d806d');
  box([0,2.79,-.61],3.40,.592,.089,'plain','a98d62');
  panel([0,2.79,-.560],X,Y,3.34,.540,'uptMarquee');
  if(stage.target)faces.at(-1).target=stage.target;
  for(const singer of uptPerformers)performer(faces,singer);
  placeNewFaces(faces,first,stage);
}

/** Paint the flush fan of paving, then place the free-standing stools at world-space chair centres. */
export function buildUptAudience(faces,panel,box,materials,stage,chairs){
  materials.uptFanPaving='assets/upt-fan-paving.webp';
  materials.uptSeatTop='assets/upt-seat-top.webp';
  const first=faces.length;
  panel([0,-.021,3.69],X,[0,0,-1],14.50,7.94,'uptFanPaving');
  placeNewFaces(faces,first,stage);

  const segments=16;
  const circle=Array.from({length:segments},(_,i)=>[Math.sin(tau*i/segments),Math.cos(tau*i/segments)]);
  const limestone=['96998a','9b9e91','a4a595','adae9e','b6b5a3','bfbba9'];
  const ground=stage.y||0;
  for(const chair of chairs){
    const radius=chair.width/2;
    const yaw=chair.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw);
    const stool=figure(faces,chair.x,0,chair.z,yaw);
    const point=(i,r,y)=>[circle[i][0]*r,y,circle[i][1]*r];
    function roundWall(r0,y0,r1,y1,stone){
      for(let i=0;i<segments;i++){
        const j=(i+1)%segments;
        const normal=tau*(i+.5)/segments+yaw;
        const daylight=(1+.73*Math.sin(normal)+.67*Math.cos(normal))*.50;
        const color=stone?limestone[Math.round(daylight*(limestone.length-1))]:'ae8052';
        stool.quad([point(i,r0,y0),point(j,r0,y0),point(j,r1,y1),point(i,r1,y1)],color);
      }
    }
    const top=chair.seat;
    roundWall(radius*.716,ground-.028,radius*.759,top-.077,true);
    roundWall(radius*.921,top-.077,radius*.985,top-.002,false);
    // The one planar seat top carries its fine grain, bevel and fasteners. The skirt
    // and the stone pedestal are individually modeled to retain a round side view.
    panel([chair.x,top,chair.z],[c,0,-s],[-s,0,-c],radius*2,radius*2,'uptSeatTop');
    faces.at(-1).outdoor=true;
  }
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
