import {basis} from './world.js?rev=dcm8.1';
import {softwareRenderer} from './software.js?rev=dcm8.1';
import {isArtwork,prepareImage,uploadTexture} from './textures.js?rev=dcm8.1';
const FOCAL=1/Math.tan(59*Math.PI/360), NEAR=.065;
const vertex=`
attribute vec3 p;attribute vec2 uv;attribute vec3 tint;
uniform vec3 eye;uniform vec3 rightDir;uniform vec3 upDir;uniform vec3 forwardDir;
uniform vec2 lens;varying vec2 texCoord;varying vec3 color;varying float depth;
void main(){vec3 d=p-eye;float z=dot(d,forwardDir);depth=z;texCoord=uv;color=tint;
gl_Position=vec4(dot(d,rightDir)*lens.x,dot(d,upDir)*lens.y,1.00087*z-.13006,z);}`;
const fragment=`
precision mediump float;uniform sampler2D tex;varying vec2 texCoord;varying vec3 color;varying float depth;
void main(){vec4 t=texture2D(tex,texCoord);if(t.a<.28)discard;
vec3 lit=t.rgb*color;float mist=smoothstep(24.,106.,depth)*.70;
gl_FragColor=vec4(mix(lit,vec3(.815,.854,.873),mist),1.);}`;
const skyVertex='attribute vec2 p;varying float height;void main(){height=p.y;gl_Position=vec4(p,1.,1.);}';
const skyFragment='precision mediump float;varying float height;uniform float horizon;void main(){float a=smoothstep(horizon-.08,horizon+1.4,height);gl_FragColor=vec4(mix(vec3(.884,.913,.924),vec3(.61,.757,.855),a),1.);}';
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
function webglRenderer(gl,world,imgs){
  const surface=program(gl,vertex,fragment),sky=program(gl,skyVertex,skyFragment);
  const skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const skyP=gl.getAttribLocation(sky,'p'),horizon=gl.getUniformLocation(sky,'horizon');
  const uniforms=Object.fromEntries(['eye','rightDir','upDir','forwardDir','lens','tex'].map(k=>[k,gl.getUniformLocation(surface,k)]));
  const attrs=['p','uv','tint'].map(k=>gl.getAttribLocation(surface,k)),groups=new Map();
  for(const face of world.faces){
    if(!groups.has(face.mat))groups.set(face.mat,[]);
    const data=groups.get(face.mat),[w,h]=face.rep, uv=[[0,0],[w,0],[w,h],[0,h]];
    for(const i of [0,1,2,0,2,3])data.push(...face.pts[i],...uv[i],...face.tint);
  }
  const scratch=document.createElement('canvas'),textures=new Map(),buffers=[];
  let batches;
  try{
    // Reserve wall artworks before the larger architectural textures.
    const keys=[...groups.keys()].sort((a,b)=>Number(isArtwork(b))-Number(isArtwork(a)));
    for(const mat of keys)textures.set(mat,uploadTexture(gl,mat,imgs[mat],scratch));
    batches=[...groups].map(([mat,data])=>{
      const buf=gl.createBuffer();buffers.push(buf);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      if(!buf||gl.getError()!==gl.NO_ERROR)throw Error('geometry unavailable');
      return {buf,texture:textures.get(mat),count:data.length/8};
    });
  }catch(error){
    for(const texture of textures.values())gl.deleteTexture(texture);
    for(const buf of buffers)gl.deleteBuffer(buf);
    gl.deleteBuffer(skyBuffer);gl.deleteProgram(sky);gl.deleteProgram(surface);
    throw error;
  }finally{scratch.width=scratch.height=1;}
  const moving=gl.createBuffer(),whiteTexture=textures.get('plain');
  return (c,camera,people)=>{
    gl.viewport(0,0,c.width,c.height);gl.clearColor(.83,.88,.91,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);gl.useProgram(sky);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.enableVertexAttribArray(skyP);gl.vertexAttribPointer(skyP,2,gl.FLOAT,false,0,0);gl.uniform1f(horizon,-Math.tan(camera.pitch)*FOCAL);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(skyP);
    const b=basis(camera);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(surface);
    gl.uniform3fv(uniforms.eye,b.pos);gl.uniform3fv(uniforms.rightDir,b.r);gl.uniform3fv(uniforms.upDir,b.u);gl.uniform3fv(uniforms.forwardDir,b.f);
    gl.uniform2f(uniforms.lens,FOCAL*c.height/c.width,FOCAL);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(uniforms.tex,0);
    attrs.forEach(a=>gl.enableVertexAttribArray(a));
    for(const b of batches){
      gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.vertexAttribPointer(attrs[0],3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(attrs[1],2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(attrs[2],3,gl.FLOAT,false,32,20);
      gl.bindTexture(gl.TEXTURE_2D,b.texture);gl.drawArrays(gl.TRIANGLES,0,b.count);
    }
    if(people.length){
      const vertices=new Float32Array(people.length*6*8);let cursor=0;
      for(const f of people)for(const i of [0,1,2,0,2,3]){
        vertices.set(f.pts[i],cursor);vertices.set(f.tint,cursor+5);cursor+=8;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,moving);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(attrs[0],3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(attrs[1],2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(attrs[2],3,gl.FLOAT,false,32,20);
      gl.bindTexture(gl.TEXTURE_2D,whiteTexture);gl.drawArrays(gl.TRIANGLES,0,people.length*6);
    }
    attrs.forEach(a=>gl.disableVertexAttribArray(a));
  };
}
export async function makeRenderer(canvas,world){
  const compact=matchMedia('(pointer:coarse), (max-width:850px)');
  let gl;
  try{gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'low-power'});}catch{}
  const imgs=await imagesFor(world.materials,compact.matches,gl?.getParameter(gl.MAX_TEXTURE_SIZE)||2048);
  let draw,hardware=false,output=canvas;
  function useSoftware(){
    if(gl&&output===canvas){
      const layer=document.createElement('canvas');
      layer.className='software-view';layer.setAttribute('aria-hidden','true');canvas.after(layer);output=layer;
    }
    const ctx=output.getContext('2d',{alpha:false});
    if(!ctx)throw Error('canvas-unavailable');
    draw=softwareRenderer(ctx,world,imgs);hardware=false;
  }
  function useGPU(){
    try{
      draw=webglRenderer(gl,world,imgs);hardware=true;
      if(output!==canvas){output.remove();output=canvas;}
    }catch(error){console.info('Switching renderer',error.message);if(output===canvas)useSoftware();}
  }
  if(gl){
    useGPU();
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(hardware)useSoftware();});
    canvas.addEventListener('webglcontextrestored',useGPU);
  }else useSoftware();
  let movingWidth=565;
  return {canvas,get hardware(){return hardware;},draw(camera,people=[],moving=false){
    const box=canvas.getBoundingClientRect(),budget=compact.matches?Math.sqrt(760000/Math.max(1,box.width*box.height)):Infinity;
    const factor=hardware?Math.min(window.devicePixelRatio||1,1.65,budget):Math.min(1.25,(moving?movingWidth:820)/Math.max(box.width,box.height),window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(box.width*factor)),h=Math.max(1,Math.round(box.height*factor));
    if(output.width!==w||output.height!==h){output.width=w;output.height=h;}
    const t=performance.now();draw(output,camera,people);
    if(!hardware&&moving){const elapsed=performance.now()-t;
      if(elapsed>70&&movingWidth>410)movingWidth-=25;
      else if(elapsed<25&&movingWidth<575)movingWidth+=10;
    }
  }};
}

