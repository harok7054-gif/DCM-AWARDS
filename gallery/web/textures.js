// Canvas and WebGL render the same prepared images, including operator uploads.
const powerOfTwo=n=>n>0&&(n&(n-1))===0;
export const isArtwork=key=>key.startsWith('work')||key.startsWith('gardenImage');

export function prepareImage(img,key,uploaded,compact,deviceLimit){
  const limit=Math.min(deviceLimit,compact?(key==='districtMosaic'?1024:512):isArtwork(key)?1024:2048);
  const fitSquare=uploaded&&(!powerOfTwo(img.width)||!powerOfTwo(img.height));
  const scale=Math.min(1,limit/Math.max(img.width,img.height));
  if(scale===1&&!fitSquare)return img;
  const canvas=document.createElement('canvas');
  if(fitSquare){
    const side=Math.min(limit,2**Math.ceil(Math.log2(Math.max(img.width,img.height))));
    canvas.width=canvas.height=side;
  }else{
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
  }
  const ctx=canvas.getContext('2d'),ratio=Math.min(canvas.width/img.width,canvas.height/img.height);
  if(fitSquare){ctx.fillStyle='#f0ede3';ctx.fillRect(0,0,canvas.width,canvas.height);}
  const w=img.width*ratio,h=img.height*ratio;
  ctx.drawImage(img,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
  return canvas;
}

export function uploadTexture(gl,key,image,scratch){
  const target=gl.TEXTURE_2D,art=isArtwork(key);
  let w=image.width,h=image.height;
  for(;;){
    const texture=gl.createTexture();
    gl.bindTexture(target,texture);
    const repeat=['snow','charcoal','oak'].includes(key)&&powerOfTwo(w)&&powerOfTwo(h);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    try{
      if(art||w!==image.width||h!==image.height){
        // Upload explicit RGBA texels, with the same bottom-left origin as the scene UVs.
        scratch.width=w;scratch.height=h;
        const ctx=scratch.getContext('2d',{willReadFrequently:true});
        ctx.setTransform(1,0,0,-1,0,h);ctx.drawImage(image,0,0,w,h);
        const rgba=ctx.getImageData(0,0,w,h).data;
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        gl.texImage2D(target,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength));
      }else{
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      }
      if(texture&&gl.getError()===gl.NO_ERROR){
        if(!art&&powerOfTwo(w)&&powerOfTwo(h)){
          gl.generateMipmap(target);
          if(gl.getError()===gl.NO_ERROR)gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        }
        if(!gl.isContextLost())return texture;
      }
    }catch(error){
      gl.deleteTexture(texture);throw error;
    }
    gl.deleteTexture(texture);
    if(gl.isContextLost()||Math.max(w,h)<=64)throw Error('texture unavailable: '+key);
    w=Math.max(1,w>>1);h=Math.max(1,h>>1);
  }
}
