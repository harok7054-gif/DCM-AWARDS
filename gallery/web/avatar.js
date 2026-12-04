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
  // Octagonal rings soften the silhouette while keeping the distant model inexpensive.
  function rounded(x,y,z,w,h,d,color){
    const rim=[[-.68,-1],[.68,-1],[1,-.66],[1,.66],[.68,1],[-.68,1],[-1,.66],[-1,-.66]];
    const ring=(dy,k)=>rim.map(([u,v])=>transform([x+u*w*k/2,y+dy,z+v*d*k/2]));
    const low=ring(-h/2,.84),mid=ring(-h*.25,1),upper=ring(h*.30,1),top=ring(h/2,.87);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,shade=1-.09*(1+rim[i][0]);
      for(const [lower,higher,k] of [[low,mid,.91],[mid,upper,1],[upper,top,1.06]])
        faces.push(makeFace([lower[i],lower[j],higher[j],higher[i]],rgb(color,shade*k)));
      faces.push(makeFace([top[i],top[j],transform([x,y+h/2,z]),top[i]],rgb(color,1.06)));
    }
  }
  const sit=a.sitting,hip=sit?(a.seatHeight??.39)+.015:.50;
  const index=a.skinIndex||0,coat=palette[index%palette.length],face=skin[index%skin.length];
  const hat=['8c5149','657d87','72876b','827692','ad825a','63768a','9a705e','688a84'][index%8];
  const stride=a.walking?Math.sin(a.stride||0):0,wave=a.wave||0;
  for(const side of [-1,1]){
    const x=side*.132,bend=side*stride*.42;
    if(sit){
      part(x,hip-.032,-.12,.21,.16,.34,'44535a');
      part(x,hip-.14,-.255,.18,.25,.17,'44535a');
      part(x,Math.max(.08,hip-.27),-.29,.215,.145,.255,'51433b');
    }else{
      part(x,hip-.20*Math.cos(bend),-.20*Math.sin(bend),.203,.40,.21,'44535a',bend);
      part(x,hip-.408*Math.cos(bend),-.408*Math.sin(bend)-.04,.23,.18,.29,'51433b',bend);
    }
  }
  const body=distant?part:rounded;
  body(0,hip+.18,.003,.52,.50,.36,coat);
  body(0,hip+.625,-.016,.46,.405,.397,face);
  body(0,hip+.823,-.006,.505,.19,.433,hat);
  part(0,hip+.76,-.008,.492,.080,.426,'eee3c7');
  body(.014,hip+.954,0,.139,.133,.135,'eee3c7');
  if(!distant){
    const hair=['574238','443d39','614b3c','4d3932'][index%4];
    rounded(0,hip+.658,.141,.425,.15,.118,hair);
    for(const side of [-1,1])part(side*.19,hip+.621,.035,.054,.11,.16,hair);
    part(.095,hip+.249,.194,.086,.204,.038,'dfb172',0,.10);
    part(-.002,hip+.302,.205,.08,.14,.04,'ebc48d',0,-.10);
    rounded(0,hip+.393,0,.445,.112,.38,'e8bc80');
    part(-.122,hip+.288,-.197,.096,.16,.043,'e8bc80',0,-.08);
    for(const side of [-1,1]){
      part(side*.102,hip+.63,-.218,.043,.049,.022,'40362f');
      part(side*.155,hip+.578,-.211,.062,.025,.014,'cf947e');
    }
    part(0,hip+.55,-.218,.049,.017,.014,'976959');
  }
  for(const side of [-1,1]){
    const raised=side===1&&wave>0,roll=raised?2.19+.18*Math.sin(wave*Math.PI*7):side*.13;
    const pitch=raised?0:sit?-.34:-side*stride*.31;
    const arm=len=>[side*.256+Math.sin(roll)*len,hip+.304-Math.cos(pitch)*Math.cos(roll)*len,-Math.sin(pitch)*len];
    part(...arm(.125),.17,.27,.196,coat,pitch,roll);
    part(...arm(.289),.15,.113,.158,face,pitch,roll);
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
