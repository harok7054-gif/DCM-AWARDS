import {basis} from './world.js?rev=dcm91';
import {inside} from './layout.js?rev=dcm91';
import {softwareRenderer} from './software.js?rev=dcm91';
import {createSky,daylightAt,snowfallAt} from './daylight.js?rev=dcm91';
import {appendSnowfall} from './snowfall.js?rev=dcm91';
import {fieldSize,fieldWidth} from './park-lights.js?rev=dcm91';
import {isArtwork,prepareImage,uploadTexture} from './textures.js?rev=dcm91';

const viewUniforms=`
uniform vec3 eye, rightDir, upDir, forwardDir;
uniform vec2 lens;
vec4 projectPoint(vec3 v) {
  return vec4(v.xy*lens, 1.00087*v.z-.13006, v.z);
}`;
const vertex=`
attribute vec3 p, tint;
attribute vec2 uv, lighting;
${viewUniforms}
varying vec2 texCoord, lightUV, surface;
varying vec3 color;
varying float depth, lightHeight;
void main() {
  vec3 d=p-eye;
  depth=dot(d,forwardDir);
  texCoord=uv; color=tint; surface=lighting;
  lightUV=vec2(.5)+p.xz*${((fieldSize-1)/(fieldSize*fieldWidth)).toFixed(10)};
  lightHeight=clamp(1.-max(0.,p.y-3.6)*.25,0.,1.);
  gl_Position=projectPoint(vec3(dot(d,rightDir),dot(d,upDir),depth));
}`;
const fragment=`
precision mediump float;
uniform sampler2D tex, lightField;
uniform vec3 ambient, fogColor;
uniform float lamps;
varying vec2 texCoord, lightUV, surface;
varying vec3 color;
varying float depth, lightHeight;
void main() {
  vec4 t=texture2D(tex,texCoord);
  if(t.a<.28) discard;
  float pool=texture2D(lightField,lightUV).r*lightHeight*lamps;
  vec3 illumination=mix(vec3(1.),ambient+pool*vec3(.98,.63,.27),surface.x);
  vec3 lit=mix(t.rgb*color*illumination,vec3(1.,.905,.67),lamps*surface.y);
  float mist=smoothstep(24.,106.,depth)*.70;
  gl_FragColor=vec4(mix(lit,fogColor,mist),1.);
}`;
const haloVertex=`
attribute vec3 p;
attribute vec2 corner, sizeBias;
${viewUniforms}
uniform float bufferHeight;
varying vec2 offset;
void main() {
  vec3 d=p-eye;
  float z=dot(d,forwardDir)-sizeBias.y;
  float radius=max(sizeBias.x,4.*z/(lens.y*bufferHeight));
  offset=corner;
  gl_Position=projectPoint(vec3(vec2(dot(d,rightDir),dot(d,upDir))+radius*corner,z));
}`;
const haloFragment=`
precision mediump float;
uniform float lamps;
varying vec2 offset;
void main() {
  float r=length(offset);
  if(r>=1.) discard;
  float core=1.-smoothstep(.025,.145,r);
  float a=lamps*(.40*pow(1.-r,3.)+.55*core);
  vec3 rgb=mix(vec3(1.,.68,.30),vec3(1.,.91,.69),core);
  gl_FragColor=vec4(rgb*a,a);
}`;
function program(gl,vs,fs){
  const shaders=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].map(([type,source])=>{
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;
  });
  const p=gl.createProgram();shaders.forEach(s=>gl.attachShader(p,s));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));shaders.forEach(s=>gl.deleteShader(s));return p;
}
function labelTexture(t){
  const c=document.createElement('canvas');c.width=512;c.height=128;const cx=c.getContext('2d');
  if(t.plaque){
    cx.fillStyle='#264536';cx.fillRect(0,0,512,128);cx.strokeStyle='#cbb385';cx.lineWidth=3;cx.strokeRect(6,6,500,116);
    cx.textAlign='center';cx.fillStyle='#fff3d8';cx.font=t.sub?'bold 52px sans-serif':'bold 36px sans-serif';cx.fillText(t.plaque,256,t.sub?68:78,475);
    if(t.sub){cx.fillStyle='#dfceac';cx.font='19px Georgia,serif';cx.fillText(t.sub,256,103);}return c;
  }
  if(t.sign){cx.fillStyle='#e1d6b9';cx.font='600 59px Georgia,serif';cx.fillText('DCM AWARDS',14,65);cx.font='19px sans-serif';cx.fillText('겨울 기획전',16,101);return c;}
  cx.fillStyle='#f5f1e4';cx.fillRect(0,0,512,128);cx.fillStyle='#393c37';cx.font='600 32px sans-serif';cx.fillText(t.label,17,56,477);
  cx.fillStyle='#715b49';cx.font='italic 24px Georgia,serif';cx.fillText(t.en,18,94,471);return c;
}
async function imagesFor(materials,compact,deviceLimit){
  const pending=Object.entries(materials),images={};
  async function loadNext(){
    for(let entry;(entry=pending.shift());){
      const [key,src]=entry;
      if(!src){const c=document.createElement('canvas');c.width=c.height=2;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,2,2);images[key]=c;continue;}
      if(typeof src==='object'){images[key]=labelTexture(src);continue;}
      const img=new Image();img.src=src;
      try{
        await img.decode();
        images[key]=prepareImage(img,key,src.startsWith('/api/media/'),compact,deviceLimit);
      }catch(e){
        if(!src.startsWith('/api/media/'))throw e;
        images[key]=labelTexture({label:'이미지를 불러올 수 없습니다',en:'DCM AWARDS'});
      }
    }
  }
  await Promise.all([loadNext(),loadNext(),loadNext()]);
  return images;
}
function uniformLocations(gl,shader,names) {
  return Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(shader,name)]));
}
function setView(gl,uniforms,b,aspect) {
  gl.uniform3fv(uniforms.eye,b.pos);
  gl.uniform3fv(uniforms.rightDir,b.r);
  gl.uniform3fv(uniforms.upDir,b.u);
  gl.uniform3fv(uniforms.forwardDir,b.f);
  gl.uniform2f(uniforms.lens,b.lens/aspect,b.lens);
}
function webglRenderer(gl,world,imgs){
  const surface=program(gl,vertex,fragment),halo=program(gl,haloVertex,haloFragment);
  const viewNames=['eye','rightDir','upDir','forwardDir','lens'];
  const uniforms=uniformLocations(gl,surface,[...viewNames,'tex','lightField','ambient','fogColor','lamps']);
  const haloUniforms=uniformLocations(gl,halo,[...viewNames,'lamps','bufferHeight']);
  const attrs=['p','uv','tint','lighting'].map(k=>gl.getAttribLocation(surface,k));
  const haloAttrs=['p','corner','sizeBias'].map(k=>gl.getAttribLocation(halo,k));
  const groups=new Map();
  for(const face of world.faces){
    if(!groups.has(face.mat))groups.set(face.mat,[]);
    const data=groups.get(face.mat),[w,h]=face.rep,uv=[[0,0],[w,0],[w,h],[0,h]];
    for(const i of [0,1,2,0,2,3])data.push(...face.pts[i],...uv[i],...face.tint,face.exposure,face.emission||0);
  }
  const scratch=document.createElement('canvas'),textures=new Map(),buffers=[];
  const field=gl.createTexture();
  let batches,haloBuffer,haloCount;
  function staticBuffer(data) {
    const buf=gl.createBuffer();buffers.push(buf);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    if(!buf||gl.getError()!==gl.NO_ERROR)throw Error('geometry unavailable');
    return buf;
  }
  try{
    const keys=[...groups.keys()].sort((a,b)=>Number(isArtwork(b))-Number(isArtwork(a)));
    for(const mat of keys)textures.set(mat,uploadTexture(gl,mat,imgs[mat],scratch));
    batches=[...groups].map(([mat,data])=>({buf:staticBuffer(data),texture:textures.get(mat),count:data.length/10}));
    gl.bindTexture(gl.TEXTURE_2D,field);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,fieldSize,fieldSize,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,world.lighting.field);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const quads=[];
    for(const light of world.lighting.halos) {
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
        quads.push(light.x,light.y,light.z,u,v,light.radius,light.bias);
    }
    haloBuffer=staticBuffer(quads);haloCount=quads.length/7;
  }catch(error){
    for(const texture of textures.values())gl.deleteTexture(texture);
    for(const buf of buffers)gl.deleteBuffer(buf);
    gl.deleteTexture(field);gl.deleteProgram(halo);gl.deleteProgram(surface);
    throw error;
  }finally{scratch.width=scratch.height=1;}

  const moving=gl.createBuffer(),whiteTexture=textures.get('plain');
  function surfaceBuffer(buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.vertexAttribPointer(attrs[0],3,gl.FLOAT,false,40,0);
    gl.vertexAttribPointer(attrs[1],2,gl.FLOAT,false,40,12);
    gl.vertexAttribPointer(attrs[2],3,gl.FLOAT,false,40,20);
    gl.vertexAttribPointer(attrs[3],2,gl.FLOAT,false,40,32);
  }
  return (c,camera,people,b,state,lamps)=>{
    gl.viewport(0,0,c.width,c.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(surface);
    setView(gl,uniforms,b,c.width/c.height);
    gl.uniform3fv(uniforms.ambient,state.ambient);gl.uniform3fv(uniforms.fogColor,state.fog);gl.uniform1f(uniforms.lamps,lamps);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,field);gl.uniform1i(uniforms.lightField,1);
    gl.activeTexture(gl.TEXTURE0);gl.uniform1i(uniforms.tex,0);
    attrs.forEach(a=>gl.enableVertexAttribArray(a));
    for(const batch of batches){
      surfaceBuffer(batch.buf);
      gl.bindTexture(gl.TEXTURE_2D,batch.texture);gl.drawArrays(gl.TRIANGLES,0,batch.count);
    }
    if(people.length){
      const vertices=new Float32Array(people.length*6*10);let cursor=0;
      for(const face of people){
        const exposure=face.outdoor||!inside(face.c[0],face.c[2])?1:0;
        for(const i of [0,1,2,0,2,3]){
          vertices.set(face.pts[i],cursor);vertices.set(face.tint,cursor+5);vertices[cursor+8]=exposure;cursor+=10;
        }
      }
      surfaceBuffer(moving);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D,whiteTexture);gl.drawArrays(gl.TRIANGLES,0,people.length*6);
    }
    attrs.forEach(a=>gl.disableVertexAttribArray(a));
    if(lamps>.001){
      gl.useProgram(halo);setView(gl,haloUniforms,b,c.width/c.height);
      gl.uniform1f(haloUniforms.lamps,lamps);gl.uniform1f(haloUniforms.bufferHeight,c.height);
      gl.bindBuffer(gl.ARRAY_BUFFER,haloBuffer);
      haloAttrs.forEach(a=>gl.enableVertexAttribArray(a));
      gl.vertexAttribPointer(haloAttrs[0],3,gl.FLOAT,false,28,0);
      gl.vertexAttribPointer(haloAttrs[1],2,gl.FLOAT,false,28,12);
      gl.vertexAttribPointer(haloAttrs[2],2,gl.FLOAT,false,28,20);
      gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES,0,haloCount);
      gl.disable(gl.BLEND);gl.depthMask(true);haloAttrs.forEach(a=>gl.disableVertexAttribArray(a));
    }
  };
}
export async function makeRenderer(canvas,world){
  const compact=matchMedia('(pointer:coarse), (max-width:850px)');
  let gl;
  try{gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});}catch{}
  const imgs=await imagesFor(world.materials,compact.matches,gl?.getParameter(gl.MAX_TEXTURE_SIZE)||2048);
  const sky=createSky(canvas);
  let draw,hardware=false,output=canvas;
  function useSoftware(){
    if(gl&&output===canvas){
      const layer=document.createElement('canvas');
      layer.className='software-view';layer.setAttribute('aria-hidden','true');canvas.after(layer);canvas.style.opacity='0';output=layer;
    }
    const ctx=output.getContext('2d',{alpha:true});
    if(!ctx)throw Error('canvas-unavailable');
    draw=softwareRenderer(ctx,world,imgs);hardware=false;
  }
  function useGPU(){
    try{
      draw=webglRenderer(gl,world,imgs);hardware=true;
      if(output!==canvas){output.remove();canvas.style.opacity='';output=canvas;}
    }catch(error){console.info('Switching renderer',error.message);if(output===canvas)useSoftware();}
  }
  if(gl){
    useGPU();
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(hardware)useSoftware();});
    canvas.addEventListener('webglcontextrestored',useGPU);
  }else useSoftware();
  let movingWidth=565;
  return {canvas,get hardware(){return hardware;},draw(camera,people=[],moving=false,epochMs=Date.now(),snowfall=snowfallAt(epochMs)){
    const box=canvas.getBoundingClientRect(),budget=compact.matches?Math.sqrt(760000/Math.max(1,box.width*box.height)):Infinity;
    const factor=hardware?Math.min(window.devicePixelRatio||1,1.65,budget):Math.min(1.25,(moving?movingWidth:820)/Math.max(box.width,box.height),window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(box.width*factor)),h=Math.max(1,Math.round(box.height*factor));
    if(output.width!==w||output.height!==h){output.width=w;output.height=h;}
    const t=performance.now(),state=daylightAt(epochMs),frame=basis(camera);
    sky(frame,w,h,state,epochMs);
    const dynamic=snowfall>0?people.slice():people;
    if(snowfall>0)appendSnowfall(dynamic,frame,epochMs,snowfall,w/h,compact.matches||!hardware);
    draw(output,camera,dynamic,frame,state,world.lighting.enabled?state.lamps:0);
    if(!hardware&&moving){const elapsed=performance.now()-t;
      if(elapsed>70&&movingWidth>410)movingWidth-=25;
      else if(elapsed<25&&movingWidth<575)movingWidth+=10;
    }
  }};
}

