// A small triangle rasterizer for browsers without WebGL. Camera and geometry are shared
// with the GPU path. Perspective-correct UVs and a depth buffer preserve room occlusion.
import {sampleLightField} from './park-lights.js?rev=dcm91';
import {dot,minus} from './world.js?rev=dcm91';
import {inside, bounds, eastWindow} from './layout.js?rev=dcm91';
const NEAR=.065;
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
  let depth,frame,pixels,surface,width=0,height=0;
  function triangle(a,b,c,face,kind){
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
    const [r,g,bl]=face.tint;
    const flat=packed((r*255)|0,(g*255)|0,(bl*255)|0);
    const edges=[[a,b],[b,c],[c,a]].filter(([p,q])=>Math.abs(p.sy-q.sy)>.000001).map(([p,q])=>p.sy<q.sy?[p,q]:[q,p]);
    for(let y=minY;y<=maxY;y++){
      const sy=y+.5;let left=Infinity,right=-Infinity;
      for(const [p,q] of edges)if(sy>=p.sy&&sy<q.sy){
        const x=p.sx+(q.sx-p.sx)*(sy-p.sy)/(q.sy-p.sy);if(x<left)left=x;if(x>right)right=x;
      }
      const x0=Math.max(0,Math.ceil(left-.5)),xEnd=Math.min(width-1,Math.floor(right-.5));if(x0>xEnd)continue;
      const dx=x0+.5-a.sx,dy=sy-a.sy;
      let iz=a.iz+izx*dx+izy*dy,uz=a.uz+uzx*dx+uzy*dy,vz=a.vz+vzx*dx+vzy*dy,index=y*width+x0;
      if(!tex){for(let x=x0;x<=xEnd;x++,index++,iz+=izx){if(iz>=depth[index]){depth[index]=iz;surface[index]=kind;pixels[index]=flat;}}continue;}
      const tw=tex.w,th=tex.h,buf=tex.bytes,wm=tw-1,hm=th-1;
      for(let x=x0;x<=xEnd;x++,index++,iz+=izx,uz+=uzx,vz+=vzx){
        if(iz<depth[index])continue;const inv=1/iz;
        const column=(Math.floor(uz*inv*tw)&wm),row=(Math.floor(vz*inv*th)&hm),sample=buf[row*tw+column];
        if((sample>>>24)<75)continue;depth[index]=iz;surface[index]=kind;
        pixels[index]=packed(((sample&255)*r)|0,(((sample>>>8)&255)*g)|0,(((sample>>>16)&255)*bl)|0);
      }
    }
  }
  // Shade only the visible pixel after the depth test. Derive world position from
  // inverse depth; a long snow terrace can then receive several separate pools of light.
  function shade(frame,zoom,state,lamps) {
    const [ar,ag,ab]=state.ambient,[fr,fg,fb]=state.fog.map(n=>255*n);
    const stepX=frame.r[0]/zoom,stepZ=frame.r[2]/zoom,left=(.5-width/2)/zoom;
    const [eyeX,eyeY,eyeZ]=frame.pos;
    for(let y=0;y<height;y++){
      const up=(height/2-y-.5)/zoom;
      let rayX=frame.f[0]+up*frame.u[0]+left*frame.r[0],rayZ=frame.f[2]+up*frame.u[2]+left*frame.r[2];
      const rayY=frame.f[1]+up*frame.u[1];
      for(let i=y*width,end=i+width;i<end;i++,rayX+=stepX,rayZ+=stepZ){
        if(!depth[i]||!surface[i])continue;
        const z=1/depth[i],kind=surface[i];
        const exposure=kind===3?.68:1,emission=kind===2?lamps:0;
        let light=0;
        if(lamps>.001){
          const heightFactor=clamp(1-Math.max(0,eyeY+z*rayY-3.6)*.25,0,1);
          if(heightFactor>0)light=lamps*heightFactor*sampleLightField(world.lighting.field,eyeX+z*rayX,eyeZ+z*rayZ);
        }
        const a=clamp((z-24)/82,0,1),fog=a*a*(3-2*a)*.70,k=(1-emission)*(1-fog);
        const color=pixels[i];
        const r=(color&255)*(1+(ar+.98*light-1)*exposure)*k+255*emission*(1-fog)+fr*fog;
        const g=((color>>>8)&255)*(1+(ag+.63*light-1)*exposure)*k+231*emission*(1-fog)+fg*fog;
        const b=((color>>>16)&255)*(1+(ab+.27*light-1)*exposure)*k+171*emission*(1-fog)+fb*fog;
        pixels[i]=packed(Math.min(255,r)|0,Math.min(255,g)|0,Math.min(255,b)|0);
      }
    }
  }
  function drawHalos(frame,zoom,lamps) {
    if(lamps<=.001)return;
    for(const light of world.lighting.halos){
      const d=[light.x-frame.pos[0],light.y-frame.pos[1],light.z-frame.pos[2]];
      const z=dot(d,frame.f)-light.bias;
      if(z<=NEAR||z>149)continue;
      const cx=width/2+zoom*dot(d,frame.r)/z,cy=height/2-zoom*dot(d,frame.u)/z;
      const radius=Math.max(2,zoom*light.radius/z),iz=1/z;
      const x0=Math.max(0,Math.floor(cx-radius)),x1=Math.min(width-1,Math.ceil(cx+radius));
      const y0=Math.max(0,Math.floor(cy-radius)),y1=Math.min(height-1,Math.ceil(cy+radius));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const i=y*width+x,r2=((x+.5-cx)**2+(y+.5-cy)**2)/(radius*radius);
        if(r2>=1||iz<depth[i])continue;
        const r=Math.sqrt(r2),t=clamp((r-.025)/.12,0,1),core=1-t*t*(3-2*t);
        const a=lamps*(.40*(1-r)**3+.55*core);
        const color=pixels[i],backgroundAlpha=(color>>>24)/255*(1-a),alpha=a+backgroundAlpha;
        if(alpha<1/255)continue;
        const red=(255*a+(color&255)*backgroundAlpha)/alpha;
        const green=((173+59*core)*a+((color>>>8)&255)*backgroundAlpha)/alpha;
        const blue=((77+99*core)*a+((color>>>16)&255)*backgroundAlpha)/alpha;
        pixels[i]=((alpha*255+.5)<<24)|((blue|0)<<16)|((green|0)<<8)|(red|0);
      }
    }
  }
  return (canvas,camera,people,b,state,lamps)=>{
    if(width!==canvas.width||height!==canvas.height){
      width=canvas.width;height=canvas.height;frame=ctx.createImageData(width,height);pixels=new Uint32Array(frame.data.buffer);depth=new Float32Array(width*height);surface=new Uint8Array(width*height);
    }
    depth.fill(0);pixels.fill(0);
    const zoom=height*b.lens*.5;
    const horizontal=width/(height*b.lens),vertical=1/b.lens;
    const capsuleX=Math.hypot(1,horizontal),capsuleY=Math.hypot(1,vertical);
    function openingVisible(x0,x1,z0,z1,y0,y1){
      const corners=[[x0,y0,z0],[x0,y1,z0],[x1,y0,z1],[x1,y1,z1]].map(p=>{
        const d=minus(p,b.pos);return [dot(d,b.r),dot(d,b.u),dot(d,b.f)];
      });
      return !(corners.every(p=>p[2]<NEAR)||corners.every(p=>p[0]<-p[2]*horizontal)||corners.every(p=>p[0]>p[2]*horizontal)||
        corners.every(p=>p[1]<-p[2]*vertical)||corners.every(p=>p[1]>p[2]*vertical));
    }
    const skipPark=inside(camera.x,camera.z)&&!openingVisible(-bounds.door-.12,bounds.door+.12,bounds.front-.32,bounds.front-.32,0,3.82)&&
      !openingVisible(bounds.right-.26,bounds.right-.26,eastWindow.nearZ-.06,eastWindow.farZ+.06,eastWindow.sill-.04,eastWindow.lintel+.08);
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
      const exposure=f.exposure??(f.outdoor||!inside(f.c[0],f.c[2])?1:0);
      const kind=f.emission?2:exposure===0?0:exposure<1?3:1;
      for(let i=1;i<poly.length-1;i++)triangle(poly[0],poly[i],poly[i+1],f,kind);
    }
    shade(b,zoom,state,lamps);
    drawHalos(b,zoom,lamps);
    ctx.putImageData(frame,0,0);
  };
}

