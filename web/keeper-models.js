// Static meshes, in metres. Local +Z points out of the character's face.
const right = [1, 0, 0], up = [0, 1, 0], forward = [0, 0, 1];
const left = [-1, 0, 0], down = [0, -1, 0], back = [0, 0, -1];
const component = (value, axis, distance) => value.map((n, i) => n + axis[i] * distance);

function characterMesh(panel, {x, y = 0, z, yaw = 0}) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  function rotate([a, b, c]) { return [a * cos + c * sin, b, c * cos - a * sin]; }
  function face(center, u, v, width, height, color) {
    const c = rotate(center), a = rotate(u), b = rotate(v);
    const normal = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const shade = .83 + .17 * Math.max(0, -.42*normal[0] + .76*normal[1] + .48*normal[2]);
    const tint = [0, 2, 4].map(i => parseInt(color.slice(i, i + 2), 16) / 255 * shade);
    panel([c[0] + x, c[1] + y, c[2] + z], a, b, width, height, 'plain', tint);
  }
  function tiltedAxes(tilt) {
    const s = Math.sin(tilt), c = Math.cos(tilt);
    return [[c, s, 0], [-s, c, 0]];
  }
  function patch(center, width, height, color, tilt = 0) {
    const [u, v] = tiltedAxes(tilt);
    face(center, u, v, width, height, color);
  }
  function block(center, width, height, depth, color, tilt = 0) {
    const [u, v] = tiltedAxes(tilt), minusU = u.map(n => -n), minusV = v.map(n => -n);
    face(component(center, forward, depth/2), u, v, width, height, color);
    face(component(center, back, depth/2), minusU, v, width, height, color);
    face(component(center, u, width/2), back, v, depth, height, color);
    face(component(center, minusU, width/2), forward, v, depth, height, color);
    face(component(center, v, height/2), u, back, width, depth, color);
    face(component(center, minusV, height/2), u, forward, width, depth, color);
  }
  // A clipped rectangle gives a soft silhouette. Two bars and four diamonds cover its cap.
  function octagon([cx, cy, cz], width, height, depth, bevel, color, underside = false) {
    const a = width/2, b = depth/2, k = Math.min(bevel, a*.5, b*.5);
    const corners = [[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b],[-a+k,-b],[-a,-b+k],[-a,b-k]];
    for (let i = 0; i < corners.length; i++) {
      const [x0,z0] = corners[i], [x1,z1] = corners[(i+1)%8], dx = x1-x0, dz = z1-z0;
      const length = Math.hypot(dx,dz);
      face([cx+(x0+x1)/2, cy, cz+(z0+z1)/2], [dx/length,0,dz/length], up, length,height,color);
    }
    const q = Math.SQRT1_2;
    for (const side of underside ? [1,-1] : [1]) {
      const level = cy + side*height/2, capV = side > 0 ? back : forward;
      face([cx,level,cz],right,capV,width,depth-2*k,color);
      face([cx,level,cz],right,capV,width-2*k,depth,color);
      for (const sx of [-1,1]) for (const sz of [-1,1]) {
        face([cx+sx*(a-k),level,cz+sz*(b-k)], [q,0,q], [side*q,0,-side*q],
          Math.SQRT2*k,Math.SQRT2*k,color);
      }
    }
  }
  return {block, octagon, patch, face};
}

function buildKeeper(mesh) {
  const {block, octagon, patch} = mesh;
  const wool = '788a62', brim = 'acb586', coat = '566e5c', skin = 'f3c599';
  const scarf = 'bd6951', brown = '573e33', brass = 'b48c56';
  for (const side of [-1,1]) {
    block([side*.119,.18,.006],.166,.24,.17,'555754');
    block([side*.119,.075,.041],.188,.15,.25,'705342');
  }
  octagon([0,.49,0],.55,.47,.38,.065,coat);
  octagon([0,.296,0],.56,.073,.39,.065,'637b64');
  for (const side of [-1,1]) {
    block([side*.297,.565,.02],.13,.31,.20,coat,side*.185);
    block([side*.322,.433,.033],.13,.115,.16,'a88056',side*.15);
  }
  octagon([0,.754,.010],.51,.104,.40,.07,scarf);
  block([-.131,.641,.200],.116,.19,.035,scarf,-.14);
  patch([-.121,.581,.221],.111,.014,'edb582',-.14);
  for (const level of [.43,.53,.625]) patch([.026,level,.193],.064,.018,brass,.08);

  octagon([0,.946,.019],.48,.338,.405,.066,skin);
  for (const side of [-1,1]) {
    patch([side*.105,.956,.225],.043,.054,brown);
    patch([side*.105-.006,.969,.227],.012,.012,'fff7dc');
    patch([side*.149,.907,.225],.056,.022,'db957b',side*-.08);
    patch([side*.103,1.017,.225],.058,.012,'927050',side*.08);
  }
  block([0,.927,.232],.040,.035,.032,'e3a47f');
  patch([0,.879,.225],.046,.013,'9e604d');
  for (const side of [-1,1]) patch([side*.025,.885,.226],.022,.012,'9e604d',side*.41);
  octagon([0,1.095,.008],.568,.115,.465,.086,brim,true);
  octagon([0,1.202,0],.526,.142,.448,.088,wool);
  octagon([-.016,1.298,-.012],.392,.069,.342,.074,wool);
  octagon([-.048,1.366,-.025],.151,.102,.143,.033,'bdc295');
  for (let i = -2; i <= 2; i++) patch([i*.067,1.088,.243],.013,.064,'93a477');
  patch([.160,1.113,.245],.070,.035,'e8d3a0',.43);

  // The lantern hangs below the mitten. The amber panes share the ordinary static material.
  const lx = .358, lz = .103, metal = '675b44';
  block([lx,.371,lz],.119,.017,.038,metal);
  for (const side of [-1,1]) block([lx+side*.052,.338,lz],.015,.069,.026,metal);
  block([lx,.302,lz],.17,.034,.147,metal);
  block([lx,.223,lz],.124,.137,.107,'ffd88c');
  block([lx,.145,lz],.167,.035,.147,metal);
  for (const side of [-1,1]) block([lx+side*.065,.224,lz+.055],.014,.145,.017,brass);
}

function buildHare(mesh) {
  const {block, octagon, patch,face} = mesh;
  const fur = 'deded2', pale = 'f4f1e5', shadow = 'c7c9bd', eye = '48463e';
  octagon([0,.166,-.039],.281,.27,.393,.057,fur);
  block([0,.210,-.255],.117,.115,.110,pale,.16);
  for (const side of [-1,1]) {
    block([side*.091,.057,.097],.094,.073,.214,pale);
    face([side*.142,.143,-.080],side>0?back:forward,up,.12,.092,shadow);
  }
  octagon([0,.336,.112],.223,.183,.223,.049,pale);
  block([0,.292,.214],.111,.076,.068,pale);
  patch([0,.310,.250],.034,.022,'9d8078');
  for (const side of [-1,1]) {
    const tilt = side*(side>0?-.22:-.11), y = side>0?.492:.510;
    block([side*.069,y,.095],.067,.221,.061,fur,tilt);
    patch([side*.069,y+.003,.127],.031,.154,'c9a9a1',tilt);
    patch([side*.069-Math.sin(tilt)*.092,y+Math.cos(tilt)*.092,.128],.061,.028,'787a6e',tilt);
    patch([side*.073,.353,.225],.028,.031,eye);
    face([side*.114,.350,.141],side>0?back:forward,up,.025,.028,eye);
  }
}

export function buildParkCharacters(panel, _box, _materials, {keeper = null, animals = []} = {}) {
  if (keeper) buildKeeper(characterMesh(panel,keeper));
  for (const animal of animals) buildHare(characterMesh(panel,animal));
}
