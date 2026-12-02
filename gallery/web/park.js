import {buildParkCharacters} from './keeper-models.js?rev=dcm8.2';
import {benches,keeper,bridge,creekZ,creekHalf,floorY,gazebo,trailPoints,gardenPlaces} from './layout.js?rev=dcm8.2';
import {concertChairs,concertApproach,districtCourt,onDistrictCourt,uptStage} from './venue-layout.js?rev=dcm8.2';
import {buildUptStage,buildUptAudience} from './upt-stage.js?rev=dcm8.2';
const X=[1,0,0],Y=[0,1,0],NZ=[0,0,-1];
const hex=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
export function buildPark(faces,panel,box,materials,garden={}){
  let seed=2271;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  function facet(points,col,mat='plain',repeat=[1,1]){
    const p=points.length===3?[...points,points[2]]:points;
    const center=[0,1,2].map(i=>p.reduce((s,a)=>s+a[i],0)/4);
    faces.push({c:center,w:Math.max(...p.map(a=>Math.abs(a[0]-center[0])))*2,pts:p,norm:Y,mat,rep:repeat,tint:typeof col==='string'?hex(col):col,twoSided:true});
  }
  // Two adjoining snow terraces leave an actual opening for the water and its banks.
  for(let x=-120;x<120;x+=3){
    const nx=x+3,center=creekZ(x),next=creekZ(nx),w=creekHalf(x),v=creekHalf(nx);
    for(const side of [-1,1]){
      const z=center+side*w,nz=next+side*v,outer=side*120;
      facet([[x,-.07,outer],[nx,-.07,outer],[nx,-.07,nz],[x,-.07,z]],'ffffff','snow',[.55,18]);
      const a=[x,-.07,z],b=[nx,-.07,nz],c=[nx,-.47,nz-side*.34],d=[x,-.47,z-side*.34];
      facet([a,b,c,d],side>0?'d1dde0':'e5eaeb');
      facet([d,c,[nx,-.93,nz-side*.81],[x,-.93,z-side*.81]],side>0?'687d7b':'83918c');
    }
    const l=center-w+.71,r=center+w-.71,nl=next-v+.71,nr=next+v-.71;
    facet([[x,-.77,l],[nx,-.77,nl],[nx,-.77,nr],[x,-.77,r]],'779b9e');
    const mid=(x+nx)*.5;
    for(let j=0;j<2;j++){
      const tz=creekZ(mid)+(random()-.5)*1.25,dx=.35+random()*.88;
      facet([[mid-dx,-.755,tz],[mid+dx,-.755,tz+.06],[mid+dx*.2,-.755,tz+.10]],j?'b9d0cd':'97b6b6');
    }
  }
  // Broad alpine faces and snow caps overlap at two depths around the park.
  for(let layer=0;layer<2;layer++){
    const n=layer?35:31,r=layer?80:107;
    const radial=(a,dist,y)=>[Math.sin(a)*dist,y,Math.cos(a)*dist];
    for(let i=0;i<n;i++){
      const a=(i+(layer?.27:0))*Math.PI*2/n,b=a+Math.PI*2/n,mid=(a+b)/2;
      const h=(layer?8:16)+(layer?8:12)*(.5+.5*Math.sin(i*2.42+layer))+(layer?2:5)*random();
      const peak=radial(mid+(random()-.5)*.036,r,h);
      const l=radial(a-.11,r+4,-1.6),c=radial(mid+.032,r-9,-1.6),right=radial(b+.1,r+4,-1.6);
      const edge=(a,k)=>a.map((s,i)=>s+(peak[i]-s)*k);
      const pl=edge(l,.61),pc=edge(c,.44+random()*.15),pr=edge(right,.63);
      facet([l,c,pc,pl],layer?'a0b2be':'899eaf');facet([c,right,pr,pc],layer?'b4c4cb':'a6b6c1');
      facet([pl,pc,peak],layer?'dbe4e7':'d9e3e9');facet([pc,pr,peak],'f0f3f3');
    }
  }
  // A pale stone approach and a stepped garden walk lead to the timber shelter.
  function paving(x,z,w,d,col){panel([x,-.033,z],X,NZ,w,d,'plain',col);}
  for(let z=8.0;z<=29;z+=.97){
    if(z>bridge.start-.4&&z<bridge.end+.4)continue;
    paving(0,z,2.78,.80,Math.round(z)%2?'b8bdba':'c3c7c3');
  }
  for(let i=1;i<17;i++)paving(-i*1.0,10.65+.24*Math.sin(i*.43),.88,1.15,i%2?'c5c9c6':'cdd0c9');
  for(let i=1;i<12;i++)paving(i*1.03,10.55,.9,1.24,'c2c8c4');
  const trail=trailPoints();
  // Share vertices at bends so the snowy shoulders and stone-dust path form one continuous loop.
  const ribbon=trail.map(([x,z],i)=>{
    const p=trail[(i+trail.length-1)%trail.length],q=trail[(i+1)%trail.length];
    const dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz);
    const edge=(side,y)=>[x-dz/len*side,y,z+dx/len*side];
    return {l:edge(1.16,-.031),r:edge(-1.16,-.031),ll:edge(1.4,-.044),rr:edge(-1.4,-.044)};
  });
  for(let i=0;i<ribbon.length;i++){
    const a=ribbon[i],b=ribbon[(i+1)%ribbon.length];
    facet([a.l,b.l,b.r,a.r],['c8c7ba','c9c8bd','c8c7bb'][i%3]);
    facet([a.ll,b.ll,b.l,a.l],'dde0d3');facet([a.r,b.r,b.rr,a.rr],'d9ded2');
  }
  function fieldstone(x,z,r){
    const base=[],upper=[];
    for(let i=0;i<6;i++){const a=i*Math.PI/3+.21;base.push([x+r*Math.cos(a),-.06,z+.72*r*Math.sin(a)]);upper.push([x+.65*r*Math.cos(a+.09),r*.42,z+.5*r*Math.sin(a+.09)]);}
    for(let i=0;i<6;i++){const j=(i+1)%6;facet([base[i],base[j],upper[j],upper[i]],i%2?'919b90':'a4ada0');facet([upper[i],upper[j],[x,r*.51,z]],'e9eeea');}
  }
  function grass(x,z,h){
    for(let i=0;i<6;i++){
      const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),w=.036;
      facet([[x+dx*.12-w,0,z+dz*.12],[x+dx*.12+w,0,z+dz*.12],[x+dx*.42,h*(.6+.08*i),z+dz*.42]],i%2?'a79773':'b7ac90');
    }
  }
  for(const [id,g] of Object.entries(gardenPlaces)){
    const cfg=garden.zones?.[id]||{},decoration=cfg.decor||({west:'grass',north:'stone',east:'mixed'})[id];
    const {x,z}=g;
    for(let i=0;i<12;i++){
      const a=i*2.3999,r=2.8+random()*1.25,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
      if(zz>z+.3&&Math.abs(xx-x)<2.4)continue;
      if((decoration==='stone'||decoration==='mixed')&&i%2===0)fieldstone(xx,zz,.25+random()*.55);
      if(garden.planting!==false&&(decoration==='grass'||decoration==='mixed'))grass(xx+.3,zz,.4+random()*.5);
    }
    const mat='gardenSign'+id;materials[mat]={label:cfg.name||g.label,en:cfg.headline||'DCM AWARDS  /  WINTER WALK'};
    for(const dx of [-.78,.78])box([x+dx,.74,z],.11,1.45,.13,'benchwood','927551');
    box([x,1.44,z],2.05,.61,.133,'benchwood','a18461');
    panel([x,1.44,z+.071],X,Y,1.93,.49,mat);
    box([x,1.76,z],2.12,.045,.22,'plain','e5e9df');
    if(cfg.published&&cfg.image){
      const frame='gardenImage'+id;materials[frame]=cfg.image;
      box([x,2.52,z],1.44,1.44,.10,'benchwood','a49272');
      panel([x,2.52,z+.056],X,Y,1.34,1.34,frame);
    }
  }
  buildUptStage(faces,panel,box,materials,uptStage);
  buildUptAudience(faces,panel,box,materials,uptStage,concertChairs);
  // Continuous stone path around the north side of the watchtower, clear of its rails.
  const entryEdges=concertApproach.map(([x,z],i,points)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
    return [[x-dz*.83,-.025,z+dx*.83],[x+dz*.83,-.025,z-dx*.83]];
  });
  for(let i=1;i<entryEdges.length;i++){
    const [a,b]=entryEdges[i-1],[c,d]=entryEdges[i];facet([a,c,d,b],i%2?'c8c1af':'c5bfad');
  }
  materials.concertWaymark={plaque:'← UPT 공연장',sub:'WEST  /  OPEN-AIR STAGE'};
  box([-17.35,.63,5.47],.12,1.3,.13,'benchwood','a48d6c');
  box([-17.35,1.32,5.47],1.98,.55,.12,'benchwood','9a7e5e');
  panel([-17.35,1.32,5.54],X,Y,1.88,.47,'concertWaymark');
  const {x:cx,z:cz,width:cw,depth:cd}=districtCourt;
  materials.districtMosaic='assets/district-map.webp';
  materials.districtSign={plaque:'9지부의 뜰',sub:'DCM  /  DISTRICT COURT'};
  panel([cx,-.022,cz],X,NZ,cw+.20,cd+.20,'plain','978a72');
  panel([cx,-.014,cz],X,NZ,cw,cd,'districtMosaic');
  for(let i=0;i<7;i++)paving(15.6+i,1.88,.84,1.20,i%2?'bfbdb1':'cfccbe');
  const signX=cx-cw/2-.45,signZ=3.59;
  for(const dz of [-.76,.76])box([signX,.64,signZ+dz],.11,1.3,.12,'benchwood','a68a6a');
  box([signX,1.45,signZ],.14,.77,2.24,'benchwood','a58f6b');
  for(const side of [-1,1])panel([signX+side*.075,1.45,signZ],[0,0,-side],Y,2.12,.67,'districtSign');
  // Plant the shelterbelt behind the compact loop. The inside edge stays open for viewing the frames.
  function spruce(x,z,h){
    const trunk=.10*h;box([x,trunk*.78,z],trunk*.34,trunk*1.8,trunk*.34,'plain','776750');
    for(let tier=0;tier<3;tier++){
      const y=h*(.19+tier*.21),r=h*(.27-tier*.052),tip=[x,y+h*(.49-tier*.045),z];
      const rim=Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3+.36),y,z+r*Math.sin(i*Math.PI/3+.36)]);
      for(let i=0;i<6;i++){
        const a=rim[i],b=rim[(i+1)%6],snow=p=>p.map((v,j)=>v+(tip[j]-v)*(.20+.06*(i%2)));
        facet([a,b,tip],['4a6555','567260','607869'][i%3]);
        facet([snow(a),snow(b),[tip[0],tip[1]+.016,tip[2]]],['c0d2c7','d4e1d7','e6ece4'][i%3]);
      }
    }
  }
  for(let i=0;i<23;i++){
    const x=-28+(i%12)*5+random()*1.7,z=-23.6-Math.floor(i/12)*5-random()*1.7;
    spruce(x,z,3.1+random()*3.7);
  }
  for(const side of [-1,1])for(let i=0;i<7;i++){
    let x=side*(22+random()*2.8);const z=-17+i*3.5;
    if(onDistrictCourt(x,z,2.15))x+=12.4;
    if(side<0&&z>2.5&&z<10.5)x=-39.3;
    spruce(x,z,2.5+random()*2.4);
  }
  if(garden.planting!==false)for(let i=0;i<34;i++){
    const side=i%2?1:-1,z=-20+(i%11)*2.6;
    const x=side*(20.8+random()*1.4),h=.39+random()*.42;if(!(x<0&&z>4.8)&&!onDistrictCourt(x,z,.55)&&Math.abs(z-1.88)>1.05)grass(x,z,h);
  }
  if(garden.lights!==false){
    for(let i=10;i<trail.length-4;i+=7){
      const q=ribbon[i].ll;box([q[0],.24,q[2]],.13,.52,.13,'plain','505b53');
      box([q[0],.51,q[2]],.15,.105,.15,'plain','f5e7bf');box([q[0],.58,q[2]],.20,.035,.20,'plain','4d5750');
    }
  }
  const beamColor='81664c';
  for(let s=0;s<26;s++){
    const z=bridge.start+(s+.5)*(bridge.end-bridge.start)/26;
    box([0,floorY(0,z)-.06,z],bridge.half*2,.12,(bridge.end-bridge.start)/26-.018,'benchwood',s%3?'c4aa87':'d5b997');
  }
  for(const side of [-1,1]){
    const x=side*bridge.half;
    for(const z of [bridge.start+.35,bridge.start+1.55,(bridge.start+bridge.end)/2,bridge.end-1.55,bridge.end-.35]){
      const y=floorY(0,z);box([x,y+.46,z],.13,.96,.13,'benchwood',beamColor);
      box([x,y+.95,z],.16,.025,.16,'snow','f9faf5');
    }
    for(const height of [.44,.88]){
      const stops=[bridge.start+.28,bridge.start+1.05,bridge.end-1.05,bridge.end-.28];
      for(let j=0;j<3;j++){
        const z0=stops[j],z1=stops[j+1],y0=floorY(0,z0)+height,y1=floorY(0,z1)+height;
        facet([[x,y0,z0],[x,y1,z1],[x,y1+.07,z1],[x,y0+.07,z0]],'82694e');
        facet([[x-.055,y0+.07,z0],[x+.055,y0+.07,z0],[x+.055,y1+.07,z1],[x-.055,y1+.07,z1]],height>.5?'dfdfd4':'ac957a');
      }
    }
  }
  const {x:gx,z:gz}=gazebo;
  box([gx,.045,gz],5.50,.23,5.50,'benchwood','c8b49a',[3,3]);
  for(const dx of [-2.42,2.42])for(const dz of [-2.42,2.42]){
    box([gx+dx,1.61,gz+dz],.21,2.95,.21,'benchwood','b1916e');
    box([gx+dx,.29,gz+dz],.32,.25,.32,'plain','867d70');
  }
  for(const d of [-2.42,2.42]){
    box([gx+d,3.01,gz],.21,.28,5.05,'benchwood','b69975');
    box([gx,3.01,gz+d],5.05,.28,.21,'benchwood','b69975');
  }
  box([gx-2.42,.88,gz],.1,.12,4.65,'benchwood','a38a67');
  for(const sz of [-1,1])box([gx+2.42,.88,gz+sz*1.82],.1,.12,1.12,'benchwood','a38a67');
  box([gx,.88,gz-2.42],4.9,.12,.1,'benchwood','a38a67');
  const roof=[[gx-3.24,3.18,gz-3.24],[gx+3.24,3.18,gz-3.24],[gx+3.24,3.18,gz+3.24],[gx-3.24,3.18,gz+3.24]];
  for(let i=0;i<4;i++){
    const a=roof[i],b=roof[(i+1)%4],peak=[gx,4.45,gz];
    facet([a,b,peak],['d0d9dc','e4e8e7','f7f6ef','ced9dc'][i]);
    facet([a,b,[b[0],b[1]-.15,b[2]],[a[0],a[1]-.15,a[2]]],'55574f');
    facet([[a[0],3.04,a[2]],[b[0],3.04,b[2]],[gx,4.17,gz]],'947b60');
  }
  const keeperStart=faces.length;
  buildParkCharacters(panel,box,materials,{keeper,animals:[]});
  const look=[Math.cos(keeper.yaw),0,-Math.sin(keeper.yaw)];
  materials.keeperName={plaque:keeper.name};panel([keeper.x,keeper.y+1.69,keeper.z],look,Y,1.95,.38,'keeperName', [1,1,1],[1,1],true);
  for(const f of faces.slice(keeperStart))f.target='keeper';
  buildParkCharacters(panel,box,materials,{keeper:null,animals:[{x:-20.0,z:-13.6,y:0,yaw:.9},{x:-20.8,z:-13.85,y:0,yaw:1.22},{x:7.7,z:-19.4,y:0,yaw:-.55}]});
  for(const b of benches.filter(b=>!b.indoor)){
    const y=b.id==='gazebo'?.16:0,back=Math.cos(b.yaw),h=b.seat;
    for(const offset of [-.21,0,.21])box([b.x,y+h-.055,b.z+offset],b.width,.11,.18,'benchwood','cfaf83');
    for(const dx of [-b.width*.37,b.width*.37]){
      box([b.x+dx,y+h/2,b.z],.105,h,.48,'plain','444a43');
      box([b.x+dx,y+h+.20,b.z+back*.29],.07,.48,.075,'plain','4e554d');
    }
    for(const dy of [.24,.43])box([b.x,y+h+dy,b.z+back*.30],b.width,.135,.095,'benchwood','bfa078');
  }
  for(let i=0;i<62;i++){
    const x=-43+86*random();if(Math.abs(x)<2.1)continue;
    const side=i%2?1:-1,z=creekZ(x)+side*(creekHalf(x)-.46+random()*.88);
    const radius=.16+random()*.44,y=Math.abs(z-creekZ(x))<creekHalf(x)?-.55:-.09;
    const ring=[],cap=[];
    for(let j=0;j<5;j++){const a=j*2*Math.PI/5;ring.push([x+Math.cos(a)*radius,y,z+Math.sin(a)*radius*.68]);cap.push([x+.04+Math.cos(a+.12)*radius*.62,y+radius*.46,z+Math.sin(a+.12)*radius*.40]);}
    for(let j=0;j<5;j++){facet([ring[j],ring[(j+1)%5],cap[(j+1)%5],cap[j]],['bdc9ca','b4bec0','9eaba9','ccd4d2','d8dedb'][j]);facet([cap[j],cap[(j+1)%5],[x+.035,y+radius*.55,z]],'e9efed');}
  }
  // Small, widely spaced path lights mark the routes without real-time lights or shadows.
  for(const [x,z] of [[-2.1,10.1],[2.1,11.8],[-2.1,22],[2.1,26],[-11,11.65],[-15.2,11.65],[10.6,11.65]]){
    box([x,.31,z],.115,.66,.115,'plain','555b54');
    box([x,.64,z],.135,.12,.135,'plain','f2e2b9');box([x,.715,z],.18,.035,.18,'plain','50564e');
  }
}

