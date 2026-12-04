// Real minutes for one full 24-hour park day. All sky and lamp timing derives from this value.
export const DAY_CYCLE_MINUTES = 24;
export const dayDuration = DAY_CYCLE_MINUTES * 60_000;
const tau = 2 * Math.PI;
const colors = [
  // Park hour, upper sky, middle sky, horizon, distance haze, outdoor surface light.
  [0,    '09132c','182c4c','415575','34435d','344971'],
  [3.5,  '0b1732','1d3151','485c79','394a65','3a4f72'],
  [5,    '233052','665979','b08c9c','7a7489','72748f'],
  [6.1,  '485c83','cd9194','ffd4a0','cab2b3','caaba0'],
  [7.7,  '718fb0','c1ced4','ffe8c2','d4d3c8','f9e5ca'],
  [10,   '527fac','9bbbd3','e0eaf0','cfdde3','fbfaf6'],
  [14,   '5684b0','9fbfd5','e2ebed','cfdce0','fffffd'],
  [16.5, '7e91b0','d4b7aa','ffdfa4','d2bdb0','ffe6c9'],
  [17.8, '565780','be7a87','ffbd83','b6959c','e5b99e'],
  [18.8, '293455','725775','d0958a','826f85','9d8593'],
  [20.3, '101c39','2e3b5b','676782','48516e','495879'],
  [22,   '09132c','182c4c','415575','34435d','344971'],
  [24,   '09132c','182c4c','415575','34435d','344971']
].map(([hour,...swatches]) => [hour,...swatches.map(hex =>
  [0,2,4].map(i => parseInt(hex.slice(i,i+2),16)/255))]);

function smooth(low, high, value) {
  const t = Math.max(0,Math.min(1,(value-low)/(high-low)));
  return t*t*(3-2*t);
}
// One light shower from 10:00 to 14:00 on alternate park days, on the shared clock.
export function snowfallAt(epochMs) {
  const day = Math.floor(epochMs/dayDuration);
  if (day%2 !== 0) return 0;
  const hour = 24*(epochMs-day*dayDuration)/dayDuration;
  return smooth(10,10.5,hour)*(1-smooth(13.5,14,hour));
}
export function daylightAt(epochMs) {
  const cycle = ((epochMs % dayDuration) + dayDuration) % dayDuration / dayDuration;
  const hour = cycle*24;
  const next = colors.findIndex(key => key[0] > hour);
  const a = colors[next-1], b = colors[next];
  const t = smooth(a[0],b[0],hour);
  const swatch = i => a[i].map((c,j) => c+(b[i][j]-c)*t);
  const angle = (cycle-.25)*tau, arc = Math.sin(angle);
  // The winter sun follows a low arc from east (+x) across the northern vista.
  const sun = [Math.cos(angle), .5*arc, -Math.sqrt(.75)*arc];
  return {
    hour, sun, moon:sun.map(n => -n),
    zenith:swatch(1), middle:swatch(2), horizon:swatch(3), fog:swatch(4), ambient:swatch(5),
    lamps:1-smooth(-.07,.16,sun[1]),
    stars:1-smooth(-.19,.025,sun[1]),
    sunWarmth:1-smooth(.025,.36,sun[1])
  };
}

const css = rgb => 'rgb('+rgb.map(c => Math.round(255*c)).join(',')+')';
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function starCatalog() {
  let seed = 4607;
  const random = () => {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return seed/4294967296;
  };
  const stars = [];
  for (let i=0;i<1050;i++) {
    const altitude = random(), azimuth = random()*tau, planar = Math.sqrt(1-altitude*altitude);
    const luminous = random()**4;
    stars.push({dir:[Math.sin(azimuth)*planar,altitude,Math.cos(azimuth)*planar],
      size:.42+1.18*luminous, strength:(.22+.75*luminous)*smooth(.02,.22,altitude),
      tone:['#eaf0ff','#a9cbff','#ffdebd','#e3eafa'][i%4]});
  }
  return stars;
}
const starField = starCatalog();

function lunarDisc() {
  const tile = document.createElement('canvas');
  tile.width=tile.height=160;
  const g=tile.getContext('2d');
  g.translate(80,80);
  g.beginPath();g.arc(0,0,78,0,tau);g.clip();
  const limb=g.createRadialGradient(-24,-24,5,-4,0,86);
  limb.addColorStop(0,'#fff9dc');limb.addColorStop(.63,'#e9e3c9');limb.addColorStop(.89,'#c7c9bf');limb.addColorStop(1,'#8695a3');
  g.fillStyle=limb;g.fillRect(-80,-80,160,160);
  // Overlapping maria and small crater rims give the moon a readable face at park scale.
  for (const [x,y,rx,ry,rot] of [[-29,-23,22,15,-.55],[1,-37,18,12,.25],[18,-13,14,21,.55],
    [-48,-3,12,24,.20],[-11,6,13,9,-.6],[38,-1,16,12,-.35],[31,36,8,6,.1]]) {
    g.fillStyle='rgba(103,117,131,.24)';
    g.beginPath();g.ellipse(x,y,rx,ry,rot,0,tau);g.fill();
  }
  for (let i=0;i<55;i++) {
    const theta=i*2.39996,rad=72*Math.sqrt((i+.5)/55),r=1.2+(i*13%29)*.12;
    const x=Math.cos(theta)*rad,y=Math.sin(theta)*rad;
    g.fillStyle='rgba(110,118,126,.18)';g.beginPath();g.arc(x,y,r,0,tau);g.fill();
    g.strokeStyle='rgba(255,254,231,.48)';g.lineWidth=.85;
    g.beginPath();g.arc(x,y,r,0,2.5);g.stroke();
  }
  return tile;
}

// The same transparent foreground and camera-aligned sky are used by both renderers.
export function createSky(viewport) {
  const sky=document.createElement('canvas');
  sky.className='park-sky';sky.setAttribute('aria-hidden','true');
  viewport.before(sky);
  const g=sky.getContext('2d',{alpha:false}),moonTexture=lunarDisc();
  let lastKey='',lastTime=-Infinity;
  return function drawSky(frame,width,height,state,timeMs) {
    const key=[width,height,...frame.f,frame.lens].join('/');
    if (key===lastKey && timeMs>=lastTime && timeMs-lastTime<100) return;
    if (sky.width!==width||sky.height!==height) {sky.width=width;sky.height=height;}
    lastKey=key;lastTime=timeMs;
    const focal=height*frame.lens/2;
    const horizonY=height*.5+focal*frame.f[1]/frame.u[1];
    const band=Math.max(1,focal*.94/(frame.u[1]**2));
    const wash=g.createLinearGradient(0,horizonY-band,0,horizonY);
    wash.addColorStop(0,css(state.zenith));wash.addColorStop(.62,css(state.middle));wash.addColorStop(1,css(state.horizon));
    g.fillStyle=wash;g.fillRect(0,0,width,height);
    function project(dir) {
      const z=dot(dir,frame.f);
      if (z<=.04) return null;
      return [width/2+focal*dot(dir,frame.r)/z,height/2-focal*dot(dir,frame.u)/z,focal/z];
    }
    if (state.stars>.005) {
      const size=Math.max(.62,Math.min(1.8,height/700))*Math.sqrt(frame.lens/1.77);
      for (const star of starField) {
        const p=project(star.dir);
        if (!p||p[0]<-5||p[0]>width+5||p[1]<-5||p[1]>height+5) continue;
        const [x,y]=p,r=star.size*size;
        g.globalAlpha=state.stars*star.strength;
        g.fillStyle=star.tone;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
        if (star.size>1.48) {
          g.globalAlpha*=.28;
          g.fillRect(x-r*2.2,y-.37*size,r*4.4,.74*size);
          g.fillRect(x-.37*size,y-r*2.7,.74*size,r*5.4);
        }
      }
      g.globalAlpha=1;
    }
    function body(dir,lunar) {
      if (dir[1]<-.055) return;
      const p=project(dir);
      if (!p) return;
      const [x,y,scale]=p,r=scale*(lunar?.034:.031),reach=r*(lunar?4.4:8.6);
      if (x+reach<0||x-reach>width||y+reach<0||y-reach>height) return;
      g.globalAlpha=smooth(-.055,.025,dir[1]);
      const glow=g.createRadialGradient(x,y,0,x,y,reach);
      const warmth=state.sunWarmth, hue=lunar?'187,212,255':('255,'+Math.round(235-52*warmth)+','+Math.round(203-78*warmth));
      glow.addColorStop(0,'rgba('+hue+',.74)');glow.addColorStop(.21,'rgba('+hue+',.30)');
      glow.addColorStop(.51,'rgba('+hue+',.11)');glow.addColorStop(1,'rgba('+hue+',0)');
      g.fillStyle=glow;g.fillRect(x-reach,y-reach,reach*2,reach*2);
      if (lunar) g.drawImage(moonTexture,x-r,y-r,r*2,r*2);
      else {
        const disc=g.createRadialGradient(x-r*.2,y-r*.2,0,x,y,r);
        disc.addColorStop(0,'#fffef2');disc.addColorStop(.83,'#fff6cc');disc.addColorStop(1,'#ffdd91');
        g.fillStyle=disc;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
      }
      g.globalAlpha=1;
    }
    body(state.sun,false);body(state.moon,true);
  };
}
