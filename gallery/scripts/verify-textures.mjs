import assert from 'node:assert/strict';
import {prepareImage,uploadTexture} from '../web/textures.js';

function canvas(){
  return {width:0,height:0,getContext:()=>({
    fillRect(){},drawImage(){},setTransform(){},
    getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  })};
}
globalThis.document={createElement:canvas};
assert.deepEqual([prepareImage({width:4096,height:4096},'work01',true,true,2048).width,
  prepareImage({width:4096,height:4096},'work01',true,false,256).height],[512,256]);
const upload=prepareImage({width:900,height:371},'work02',true,true,2048);
assert.deepEqual([upload.width,upload.height],[512,512]);
const map=prepareImage({width:1024,height:2048},'districtMosaic',false,true,2048);
assert.deepEqual([map.width,map.height],[512,1024]);

function driver(limit,{mipFailure=false}={}){
  let error=0;
  return {
    NO_ERROR:0,TEXTURE_MIN_FILTER:1,LINEAR:2,LINEAR_MIPMAP_LINEAR:3,
    levels:[],discarded:0,mips:0,minFilter:null,
    createTexture:()=>({}),bindTexture(){},pixelStorei(){},isContextLost:()=>false,
    deleteTexture(){this.discarded++;},
    texParameteri(_target,name,value){if(name===this.TEXTURE_MIN_FILTER)this.minFilter=value;},
    texImage2D(...args){
      const width=args.length===9?args[3]:args[5].width;
      this.levels.push(width);if(width>limit)error=0x0505;
    },
    getError(){const previous=error;error=0;return previous;},
    generateMipmap(){this.mips++;if(mipFailure)error=0x0505;}
  };
}
const art=driver(256);uploadTexture(art,'work02',{width:512,height:512},canvas());
assert.deepEqual(art.levels,[512,256]);assert.equal(art.discarded,1);
assert.equal(art.mips,0);assert.equal(art.minFilter,art.LINEAR);
const wall=driver(512,{mipFailure:true});uploadTexture(wall,'sidewall',{width:512,height:512},canvas());
assert.equal(wall.mips,1);assert.equal(wall.minFilter,wall.LINEAR);
const unallocated=driver(0);
assert.throws(()=>uploadTexture(unallocated,'work03',{width:512,height:512},canvas()),/texture unavailable/);
assert.deepEqual(unallocated.levels,[512,256,128,64]);
console.log('PASS mobile texture bounds, level-zero artworks, allocation retry and fallback, incomplete optional mip levels');
