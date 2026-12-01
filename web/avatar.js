const palette=['a94f35','486a70','587255','6c6583','b07936','5c718b','957260','537b78'];
const skin=['d3a887','b7896b','e1b99b','a47860'];
const rgbMap=new Map();
function rgb(color,shade){
  const key=color+shade;
  if(!rgbMap.has(key))rgbMap.set(key,[0,2,4].map(i=>Math.min(1,parseInt(color.slice(i,i+2),16)/255*shade)));
  return rgbMap.get(key);
}
const quadIndices=[[0,1,5,4],[3,2,1,0],[2,3,7,6],[1,2,6,5],[3,0,4,7],[4,5,6,7]];
const light=[1,.66,.78,.88,.82,1.06];
const makeFace=(pts,tint)=>({pts,tint,c:pts[0],rep:[1,1],twoSided:true,w:1,mat:'plain'});
function model(faces,a,distant=false){
  const sy=Math.sin(a.yaw),cy=Math.cos(a.yaw),base=a.ground+(a.lift||0);
  const transform=([x,y,z])=>[a.x+cy*x-sy*z,base+y,a.z+sy*x+cy*z];
  function part(x,y,z,w,h,d,color,angle=0,roll=0){
    const co=Math.cos(angle),si=Math.sin(angle),cr=Math.cos(roll),sr=Math.sin(roll),points=[];
    for(const v of [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]]){
      const vx=v[0]*w/2,vy=v[1]*h/2,vz=v[2]*d/2;
      const py=vy*co-vz*si,pz=vy*si+vz*co;points.push(transform([x+vx*cr-py*sr,y+vx*sr+py*cr,z+pz]));
    }
    for(let i=0;i<6;i++)faces.push(makeFace(quadIndices[i].map(j=>points[j]),rgb(color,light[i])));
  }
  const sit=a.sitting,seatHeight=a.seatHeight??.40;
  const hip=sit?seatHeight+.015:.79,torso=hip+.30;
  const coat=palette[(a.skinIndex||0)%palette.length],face=skin[(a.skinIndex||0)%skin.length];
  const stride=a.stride||0,wave=a.wave||0;
  // Two articulated legs tuck under the body when the visitor sits.
  for(const side of [-1,1]){
    const x=side*.121;
    if(sit){part(x,hip-.008,-.153,.182,.18,.43,'38434a');part(x,hip-.23,-.33,.16,.36,.17,'424c50');part(x,Math.max(.09,hip-.44),-.385,.19,.16,.27,'393630');}
    else{const angle=side*Math.sin(stride)*.32*(a.walking?1:0);
      part(x,hip-.36*Math.cos(angle),-.36*Math.sin(angle),.185,.72,.198,'414c51',angle);
      part(x,hip-.68*Math.cos(angle),-.68*Math.sin(angle)-.04,.203,.18,.29,'3c3834',angle);}
  }
  if(distant){
    part(0,torso,0,.51,.70,.34,coat);part(0,torso+.54,0,.30,.32,.28,face);
    part(0,torso+.72,0,.33,.10,.31,'454944');
    for(const side of [-1,1]){
      const waving=side===1&&wave>0,roll=waving?2.1+.18*Math.sin(wave*Math.PI*7):side*.09;
      part(side*.29+Math.sin(roll)*.20,torso+.23-Math.cos(roll)*.2,0,.145,.43,.16,coat,0,roll);
    }
    return;
  }
  part(0,torso,0,.49,.65,.32,coat);part(0,torso+.29,0,.39,.12,.29,coat);
  part(0,torso+.38,0,.31,.095,.275,'d1b68f');
  part(-.10,torso+.24,-.175,.085,.21,.043,'d1b68f');
  part(0,torso+.55,-.012,.30,.29,.282,face);
  part(0,torso+.715,.003,.34,.115,.307,'454944');part(0,torso+.78,.008,.275,.055,.25,'545851');
  part(0,torso+.59,.136,.285,.195,.035,'50423a');
  for(const eye of [-.065,.065])part(eye,torso+.569,-.156,.028,.027,.014,'51463c');
  for(const side of [-1,1]){
    const raised=side===1&&wave>0;
    const roll=raised?(.93+Math.sin(wave*Math.PI*7)*.105)*2.15:side*.095;
    const pitch=!raised&&a.walking?-side*Math.sin(stride)*.28:sit?-.26:0;
    const down=(len)=>[side*.294+Math.sin(roll)*len,torso+.235-Math.cos(pitch)*Math.cos(roll)*len,-Math.sin(pitch)*len];
    part(...down(.197),.148,.39,.185,coat,pitch,roll);
    part(...down(.433),.14,.13,.154,face,pitch,roll);
  }
}
export function avatarFaces(actors,camera){
  const out=[],detailDistance=actors.length>45?6:12;
  for(const actor of actors){
    const dx=actor.x-camera.x,dz=actor.z-camera.z,dist=Math.hypot(dx,dz);
    if(dist>45||dx*Math.sin(camera.yaw)-dz*Math.cos(camera.yaw)<-1.2)continue;
    // A small ground contact patch is cheaper than a shadow map.
    const x=actor.x,z=actor.z,r=actor.sitting?.35:.25,y=actor.ground+.010;
    out.push(makeFace([[x-r,y,z-.14],[x+r,y,z-.14],[x+r*.78,y,z+.18],[x-r*.78,y,z+.18]],rgb('99998c',1)));
    model(out,actor,dist>detailDistance);
  }
  return out;
}


export function firstPersonWave(faces,camera,phase,index){
  const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
  const right=[cy,0,sy],up=[-sy*sp,cp,cy*sp],front=[sy*cp,sp,-cy*cp];
  const smooth=Math.min(1,phase*7,(1-phase)*7),sway=Math.sin(phase*6*Math.PI)*.037*smooth;
  function block(x,y,z,w,h,d,color){
    const points=[];
    for(const [a,b,c] of [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]]){
      const vx=x+a*w/2+sway*(b+1)*.5,vy=y+b*h/2-(1-smooth)*.33,vz=z+c*d/2;
      points.push([camera.x,camera.y,camera.z].map((v,i)=>v+right[i]*vx+up[i]*vy+front[i]*vz));
    }
    for(let i=0;i<6;i++)faces.push(makeFace(quadIndices[i].map(j=>points[j]),rgb(color,light[i])));
  }
  block(.195+sway,-.19,.50,.104,.24,.105,palette[index%palette.length]);
  block(.195+sway*1.6,-.045,.51,.10,.104,.08,skin[index%skin.length]);
}
