// A small triangle rasterizer for browsers without WebGL. Camera and geometry are shared
// with the GPU path. Perspective-correct UVs and a depth buffer preserve room occlusion.
import {basis,dot,minus} from './world.js?rev=dcm8.1';
import {inside, bounds, scalePlan} from './layout.js?rev=dcm8.1';
const FOCAL=1/Math.tan(59*Math.PI/360),NEAR=.065;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function mipChain(image,c){
  const levels=[];
  for(let w=image.width,h=image.height;;w=Math.max(1,w>>1),h=Math.max(1,h>>1)){
    c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,w,h);
    const raw=ctx.getImageData(0,0,w,h).data;levels.push({w,h,bytes:new Uint32Array(raw.buffer)});
    if(w===1&&h===1)break;
  }
  return levels;
}
function clipNear(input){
  const out=[];let a=input.at(-1);
  for(const b of input){
    if((a.z>=NEAR)!==(b.z>=NEAR)){
      const t=(NEAR-a.z)/(b.z-a.z);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:NEAR,u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t});
    }
    if(b.z>=NEAR)out.push(b);a=b;
  }
  return out;
}
function packed(r,g,b){return (255<<24)|(b<<16)|(g<<8)|r;}
export function softwareRenderer(ctx,world,imgs){
  const scratch=document.createElement('canvas');
  const textures=Object.fromEntries(Object.entries(imgs).filter(([key])=>key!=='plain').map(([k,im])=>[k,mipChain(im,scratch)]));
  scratch.width=scratch.height=1;
  let depth,frame,pixels,width=0,height=0;
  function triangle(a,b,c,face,fog){
    const x1=b.sx-a.sx,x2=c.sx-a.sx,y1=b.sy-a.sy,y2=c.sy-a.sy,det=x1*y2-y1*x2;
    if(Math.abs(det)<.025)return;
    const minY=Math.max(0,Math.ceil(Math.min(a.sy,b.sy,c.sy)-.5)),maxY=Math.min(height-1,Math.floor(Math.max(a.sy,b.sy,c.sy)-.5));
    if(maxY<minY)return;
    const grad=(p)=>[((b[p]-a[p])*y2-(c[p]-a[p])*y1)/det,(x1*(c[p]-a[p])-x2*(b[p]-a[p]))/det];
    const [izx,izy]=grad('iz'),[uzx,uzy]=grad('uz'),[vzx,vzy]=grad('vz');
    const chain=textures[face.mat];let tex=null;
    if(chain){
      const uvArea=Math.abs((b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u));
      const ratio=Math.sqrt(chain[0].w*chain[0].h*uvArea/Math.abs(det));
      const lev=clamp(Math.floor(Math.log2(Math.max(1,ratio))),0,chain.length-1);tex=chain[lev];
    }
    const r=face.tint[0]*(1-fog),g=face.tint[1]*(1-fog),bl=face.tint[2]*(1-fog);
    const fr=208*fog,fg=218*fog,fb=223*fog;
    const flat=packed((r*255+fr)|0,(g*255+fg)|0,(bl*255+fb)|0);
    const edges=[[a,b],[b,c],[c,a]].filter(([p,q])=>Math.abs(p.sy-q.sy)>.000001).map(([p,q])=>p.sy<q.sy?[p,q]:[q,p]);
    for(let y=minY;y<=maxY;y++){
      const sy=y+.5;let left=Infinity,right=-Infinity;
      for(const [p,q] of edges)if(sy>=p.sy&&sy<q.sy){
        const x=p.sx+(q.sx-p.sx)*(sy-p.sy)/(q.sy-p.sy);if(x<left)left=x;if(x>right)right=x;
      }
      const x0=Math.max(0,Math.ceil(left-.5)),xEnd=Math.min(width-1,Math.floor(right-.5));if(x0>xEnd)continue;
      const dx=x0+.5-a.sx,dy=sy-a.sy;
      let iz=a.iz+izx*dx+izy*dy,uz=a.uz+uzx*dx+uzy*dy,vz=a.vz+vzx*dx+vzy*dy,index=y*width+x0;
      if(!tex){for(let x=x0;x<=xEnd;x++,index++,iz+=izx){if(iz>=depth[index]){depth[index]=iz;pixels[index]=flat;}}continue;}
      const tw=tex.w,th=tex.h,buf=tex.bytes,wm=tw-1,hm=th-1;
      for(let x=x0;x<=xEnd;x++,index++,iz+=izx,uz+=uzx,vz+=vzx){
        if(iz<depth[index])continue;const inv=1/iz;
        const column=(Math.floor(uz*inv*tw)&wm),row=(Math.floor(vz*inv*th)&hm),sample=buf[row*tw+column];
        if((sample>>>24)<75)continue;depth[index]=iz;
        pixels[index]=packed((((sample&255)*r)+fr)|0,((((sample>>>8)&255)*g)+fg)|0,((((sample>>>16)&255)*bl)+fb)|0);
      }
    }
  }
  return (canvas,camera,people)=>{
    if(width!==canvas.width||height!==canvas.height){
      width=canvas.width;height=canvas.height;frame=ctx.createImageData(width,height);pixels=new Uint32Array(frame.data.buffer);depth=new Float32Array(width*height);
    }
    depth.fill(0);
    const b=basis(camera),zoom=height*FOCAL*.5,hz=height*.5+Math.tan(camera.pitch)*zoom;
    for(let y=0;y<height;y++){
      const k=clamp((hz-y)/(height*.76),0,1);
      pixels.fill(packed(228-65*k,236-39*k,240-19*k),y*width,(y+1)*width);
    }
    const horizontal=width/(height*FOCAL),vertical=1/FOCAL;
    const capsuleX=Math.hypot(1,horizontal),capsuleY=Math.hypot(1,vertical);
    function openingVisible(x0,x1,z0,z1,y0,y1){
      const corners=[[x0,y0,z0],[x0,y1,z0],[x1,y0,z1],[x1,y1,z1]].map(p=>{
        const d=minus(p,b.pos);return [dot(d,b.r),dot(d,b.u),dot(d,b.f)];
      });
      return !(corners.every(p=>p[2]<NEAR)||corners.every(p=>p[0]<-p[2]*horizontal)||corners.every(p=>p[0]>p[2]*horizontal)||
        corners.every(p=>p[1]<-p[2]*vertical)||corners.every(p=>p[1]>p[2]*vertical));
    }
    const skipPark=inside(camera.x,camera.z)&&!openingVisible(-bounds.door-.12,bounds.door+.12,bounds.front-.32,bounds.front-.32,0,3.82)&&
      !openingVisible(bounds.right-.26,bounds.right-.26,3.61*scalePlan,5.52*scalePlan,.96,3.25);
    for(const group of [world.faces,people])for(const f of group){
      if(skipPark&&f.outdoor)continue;
      if(f.radius!==undefined){
        const dx=f.c[0]-b.pos[0],dy=f.c[1]-b.pos[1],dz=f.c[2]-b.pos[2],r=f.radius;
        const forward=dx*b.f[0]+dy*b.f[1]+dz*b.f[2];
        if(forward+r<NEAR||Math.abs(dx*b.r[0]+dz*b.r[2])>horizontal*forward+r*capsuleX||
           Math.abs(dx*b.u[0]+dy*b.u[1]+dz*b.u[2])>vertical*forward+r*capsuleY)continue;
      }
      if(!f.twoSided&&dot(minus(b.pos,f.c),f.norm)<=0)continue;
      const [uMax,vMax]=f.rep,uvs=[[0,vMax],[uMax,vMax],[uMax,0],[0,0]];
      const corners=f.pts.map((p,i)=>{const d=minus(p,b.pos);return{x:dot(d,b.r),y:dot(d,b.u),z:dot(d,b.f),u:uvs[i][0],v:uvs[i][1]};});
      const poly=clipNear(corners);if(poly.length<3)continue;
      for(const p of poly){p.iz=1/p.z;p.uz=p.u*p.iz;p.vz=p.v*p.iz;p.sx=width/2+p.x*p.iz*zoom;p.sy=height/2-p.y*p.iz*zoom;}
      if(poly.every(p=>p.sx<0)||poly.every(p=>p.sx>width)||poly.every(p=>p.sy<0)||poly.every(p=>p.sy>height))continue;
      // A nearly horizontal ground plane spans the frustum; its centre is not a fog sample.
      const d=dot(minus(f.c,b.pos),b.f),a=clamp((d-24)/82,0,1),fog=f.w>80?0:a*a*(3-2*a)*.7;
      for(let i=1;i<poly.length-1;i++)triangle(poly[0],poly[i],poly[i+1],f,fog);
    }
    ctx.putImageData(frame,0,0);
  };
}

