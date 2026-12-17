// Everything around the station: cracked asphalt, a dusty city lot, a road,
// a skyline of crumbling buildings, scrub, the power line, sky and light.
// Kept loose: washes, not objects.
import * as THREE from 'three';
import { canvas, toTex, paint, grain, crack, weed, washEdge, reseed, rr, rng } from './tex.js';
import { mat } from './station.js';

// ------------------------------------------------------------------ sky
const skyVert = `varying vec3 vDir; void main(){ vDir=normalize(position); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_Position.z=gl_Position.w; }`;
const skyFrag = `
precision highp float;
varying vec3 vDir;
uniform vec3 top, mid, low, glow, cloud; uniform vec3 sunDir; uniform vec3 moonDir;
uniform float sunGlow, sunDisc, cloudAmt, stars, moon;
uniform sampler2D clouds;
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){
  vec3 d=normalize(vDir);
  float h=d.y;
  vec3 col=mix(low,mid,smoothstep(-.02,.22,h));
  col=mix(col,top,smoothstep(.2,.75,h));
  float s=max(dot(d,sunDir),0.);
  // glow around the sun / along the horizon below it
  float hz=exp(-abs(h)*7.)*pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(sunDir.x,0.,sunDir.z))),0.),3.);
  col+=glow*(pow(s,6.)*.55+hz*.5)*sunGlow;
  col=mix(col,mix(glow,vec3(1.),.4),smoothstep(.9975,.999,s)*sunDisc*(1.-moon));
  // moon: a pale disc with a soft halo
  float ms=max(dot(d,moonDir),0.);
  col+=vec3(.82,.86,.95)*smoothstep(.99955,.9998,ms)*moon + glow*(pow(ms,80.)*.35+pow(ms,12.)*.08)*moon;
  // painted clouds, lit from the sun side
  vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5, asin(clamp(h,-1.,1.))/3.1415926+.5);
  float c=texture2D(clouds,uv).r*cloudAmt*smoothstep(.0,.12,h);
  vec3 cc=cloud*(.85+.35*pow(s,3.)) + glow*pow(s,4.)*.3*sunGlow;
  col=mix(col,cc,clamp(c,0.,1.));
  // stars
  vec3 g=floor(d*420.);
  float st=step(.9965,hash(g))*smoothstep(.05,.35,h)*(1.-c*1.5);
  col+=vec3(.9,.92,1.)*st*stars*.9;
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

function cloudTexture() {
  reseed(21);
  const w = 2048, h = 1024, [c, g] = canvas(w, h);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  // long dry-brushed streaks in the upper half (v>.5 is above the horizon)
  g.filter = 'blur(7px)';
  for (let i = 0; i < 70; i++) {
    const y = h * rr(.08, .45), x = rr(-100, w), L = rr(180, 620);
    g.strokeStyle = `rgba(255,255,255,${rr(.25, .7)})`; g.lineWidth = rr(8, 34);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y + rr(-30, 20), x + L, y + rr(-20, 20)); g.stroke();
  }
  // a few rounder masses low on the horizon
  g.filter = 'blur(14px)';
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(255,255,255,${rr(.2, .5)})`;
    g.beginPath(); g.ellipse(rr(0, w), h * rr(.36, .47), rr(60, 200), rr(14, 40), 0, 0, 7); g.fill();
  }
  g.filter = 'none';
  const t = toTex(c, { srgb: false, wrap: true });
  t.flipY = false;
  return t;
}

// ------------------------------------------------------------------ ground
function asphaltTexture() {
  reseed(33);
  const w = 2048, h = 2048, [c, g] = canvas(w, h);
  paint(g, w, h, '#8f8a82', { strokes: 1000, len: [80, 300], width: [20, 60], vary: .07, alpha: .16 });
  // faded concrete pads under the island and in front of the shop (texture centre = world -3,2 ; 34x26 m)
  const toPx = (x, z) => [((x + 3) / 34 + .5) * w, ((z - 2) / 26 + .5) * h];
  g.fillStyle = 'rgba(205,196,176,.75)';
  { const [a, b] = toPx(-11.5, -3), [c2, d] = toPx(.5, 3.6); g.fillRect(a, b, c2 - a, d - b); }
  { const [a, b] = toPx(.5, -1), [c2, d] = toPx(12, 2.6); g.fillRect(a, b, c2 - a, d - b); }
  // patches of old repair and sun-bleached tar
  for (let i = 0; i < 26; i++) {
    g.fillStyle = rr(0, 1) < .5 ? `rgba(70,66,62,${rr(.15, .3)})` : `rgba(180,172,158,${rr(.12, .25)})`;
    g.fillRect(rr(0, w), rr(0, h), rr(60, 260), rr(40, 180));
  }
  for (let i = 0; i < 30; i++) {
    const x = rr(0, w), y = rr(0, h), r = rr(40, 220), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(60,56,52,${rr(.12, .3)})`); gr.addColorStop(1, 'rgba(60,56,52,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * rr(.4, 1), rr(0, 3), 0, 7); g.fill();
  }
  [[-6.6, .8, 120], [-4.4, 1.1, 80], [-7.5, 1.5, 60], [5.8, 1.6, 90]].forEach(([x, z, r]) => {
    const [px, py] = toPx(x, z), gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, 'rgba(40,36,32,.4)'); gr.addColorStop(1, 'rgba(40,36,32,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(px, py, r, r * .6, 0, 0, 7); g.fill();
  });
  // faded parking lines
  g.fillStyle = 'rgba(232,222,190,.45)';
  for (let m = -14; m <= -6; m += 3) { const [a, b] = toPx(m, 6); g.fillRect(a, b, 10, 220); }
  // the crack network: long fissures, alligator cracking, weeds in the seams
  for (let i = 0; i < 70; i++) {
    const pts = crack(g, rr(0, w), rr(0, h), 6 + (rr(0, 10) | 0), rr(0, 6.3), 2.6, 'rgba(40,36,32,.75)', rr(2, 5));
    if (rr(0, 1) < .35) for (let k = 0; k < 3; k++) { const p = pts[(rr(0, pts.length) | 0)]; crack(g, p[0], p[1], 3, rr(0, 6.3), 1.4, 'rgba(40,36,32,.6)', 1.5); }
    if (rr(0, 1) < .5) { const p = pts[(rr(0, pts.length) | 0)]; weed(g, p[0], p[1], 2.2); }
  }
  for (let i = 0; i < 60; i++) weed(g, rr(0, w), rr(0, h), rr(1.2, 2.6), rr(0, 1) < .5 ? '#6f7d4c' : '#8a8a54');
  grain(g, w, h, .06);
  washEdge(g, w, h, .06, .9, 4);
  return toTex(c);
}
function roadTexture() {
  reseed(44);
  const w = 2048, h = 256, [c, g] = canvas(w, h);
  paint(g, w, h, '#7d7972', { strokes: 500, len: [100, 400], width: [10, 30], vary: .08, alpha: .2 });
  g.fillStyle = 'rgba(235,214,140,.6)';
  for (let x = 40; x < w; x += 256) g.fillRect(x, h * .48, 130, 8);
  for (let i = 0; i < 40; i++) crack(g, rr(0, w), rr(0, h), 4 + (rr(0, 6) | 0), rr(0, 6.3), 1.4, 'rgba(40,38,34,.6)', 2);
  grain(g, w, h, .06);
  const m = g.createLinearGradient(0, 0, 0, h);
  m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.14, 'rgba(0,0,0,1)'); m.addColorStop(.86, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  return toTex(c, { wrap: true });
}
function lotTexture() {
  reseed(55);
  const w = 1024, h = 1024, [c, g] = canvas(w, h);
  paint(g, w, h, '#b7a88e', { strokes: 420, len: [100, 400], width: [30, 90], vary: .08, alpha: .2 });
  g.filter = 'blur(16px)';
  for (let i = 0; i < 46; i++) { g.fillStyle = ['rgba(120,112,100,.35)', 'rgba(205,190,160,.35)', 'rgba(130,135,100,.3)'][i % 3]; g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(40, 180), rr(20, 70), rr(0, 3), 0, 7); g.fill(); }
  g.filter = 'none';
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,84,76,${rr(.2, .45)})`; g.fillRect(rr(0, w), rr(0, h), rr(3, 12), rr(2, 8)); } // rubble flecks
  grain(g, w, h, .05);
  return toTex(c, { wrap: true });
}
function blobTexture(seed, colors) {
  const R = rng(seed);
  const w = 256, h = 256, [c, g] = canvas(w, h);
  g.filter = 'blur(2px)';
  for (let i = 0; i < 26; i++) {
    const a = R() * Math.PI, d = Math.pow(R(), .6) * 80;
    const x = 128 + Math.cos(a) * d * 1.2 * (R() < .5 ? -1 : 1), y = 200 - Math.sin(a) * d * .9;
    g.fillStyle = colors[(R() * colors.length) | 0]; g.globalAlpha = .55 + R() * .35;
    g.beginPath(); g.ellipse(x, y, 18 + R() * 30, 12 + R() * 22, R() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1; g.filter = 'none';
  g.strokeStyle = colors[0]; g.lineWidth = 3;
  for (let i = 0; i < 10; i++) { const x = 128 + (R() - .5) * 140; g.beginPath(); g.moveTo(128, 236); g.lineTo(x, 236 - 60 - R() * 70); g.stroke(); }
  return toTex(c);
}

// ------------------------------------------------------------------ city
// facade texture: a washy concrete or brick face with a grid of dark windows,
// some boarded, some just holes
function facadeTexture(seed, base) {
  const R = rng(seed);
  const w = 512, h = 1024, [c, g] = canvas(w, h);
  paint(g, w, h, base, { strokes: 160, dir: Math.PI / 2, len: [60, 240], width: [14, 40], vary: .09, alpha: .2 });
  const cols = 4 + (R() * 4 | 0), rows = 9 + (R() * 8 | 0);
  const cw = w / cols, rh = h / rows;
  for (let j = 1; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cw + cw * .22, y = j * rh + rh * .2, ww = cw * .56, hh = rh * .55, r = R();
    g.fillStyle = r < .12 ? 'rgba(150,120,90,.65)' : r < .2 ? 'rgba(0,0,0,0)' : `rgba(40,38,44,${.55 + R() * .3})`;
    g.fillRect(x, y, ww, hh);
  }
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(60,46,40,.25)'; g.fillRect(R() * w, R() * h * .3, 4 + R() * 10, h * (.2 + R() * .5)); } // streaks
  return toTex(c);
}
// a block with a broken, crumbling roofline: an extruded outline
function ruin(x, z, wdt, hgt, dep, M, seed, rot = 0) {
  const R = rng(seed);
  const s = new THREE.Shape();
  s.moveTo(-wdt / 2, 0); s.lineTo(wdt / 2, 0);
  // right side, then a ragged top from right to left
  const steps = 10 + (R() * 8 | 0);
  let y = hgt * (.75 + R() * .25);
  s.lineTo(wdt / 2, y);
  for (let i = 1; i <= steps; i++) {
    const px = wdt / 2 - wdt * i / steps;
    if (R() < .3) { y = hgt * (.5 + R() * .5); s.lineTo(px + wdt / steps * .4, y); }        // a fresh break
    else if (R() < .25) { s.lineTo(px + wdt / steps * .5, y - hgt * (.04 + R() * .1)); }    // a notch
    s.lineTo(px, y);
  }
  s.lineTo(-wdt / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: false });
  // map the facade texture across the front by world size
  const uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + wdt / 2) / wdt, p.getY(i) / hgt);
  const m = new THREE.Mesh(geo, M);
  m.position.set(x, 0, z); m.rotation.y = rot;
  return m;
}

export function buildEnv(scene) {
  const env = new THREE.Group(); scene.add(env);
  scene.background = new THREE.Color('#efe5cf');
  scene.fog = new THREE.Fog('#dfe1d6', 80, 1000);

  const skyU = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
    glow: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
    moonDir: { value: new THREE.Vector3(.18, .24, -.95).normalize() },
    sunGlow: { value: 0 }, sunDisc: { value: 0 }, cloudAmt: { value: .5 }, stars: { value: 0 }, moon: { value: 0 },
    clouds: { value: cloudTexture() }
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), new THREE.ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag, uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -1; sky.frustumCulled = false; env.add(sky);

  const hemi = new THREE.HemisphereLight('#a9bfdc', '#d6b487', 1.5); env.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d8', 2.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 26, top: 24, bottom: -20, near: 1, far: 160 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  env.add(sun, sun.target);

  // the lot, the forecourt, the road
  const lt = lotTexture(); lt.repeat.set(70, 70);
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), mat({ map: lt }));
  lot.rotation.x = -Math.PI / 2; lot.receiveShadow = true; env.add(lot);
  const fc = new THREE.Mesh(new THREE.PlaneGeometry(34, 26), mat({ map: asphaltTexture(), transparent: true, depthWrite: false }));
  fc.rotation.x = -Math.PI / 2; fc.position.set(-3, .02, 2); fc.receiveShadow = true; fc.renderOrder = 1; env.add(fc);
  const rt = roadTexture(); rt.repeat.set(12, 1);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(600, 8), mat({ map: rt, transparent: true, depthWrite: false }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, .015, -17); road.receiveShadow = true; road.renderOrder = 1; env.add(road);

  // the city: three bands of crumbling blocks, nearer ones warmer and more defined
  const facades = ['#a89a8c', '#9c8c84', '#b1a28c', '#8f8a8c', '#a5866e', '#9a9488'].map((c, i) => mat({ map: facadeTexture(10 + i, c) }));
  const R = rng(5);
  const bands = [
    { z: [-70, -110], n: 16, w: [10, 26], h: [10, 28], spread: 260 },
    { z: [-150, -230], n: 22, w: [16, 40], h: [22, 60], spread: 520 },
    { z: [-280, -380], n: 24, w: [24, 60], h: [40, 110], spread: 900 }
  ];
  bands.forEach((b, bi) => {
    for (let i = 0; i < b.n; i++) {
      const x = (i / b.n - .5) * b.spread + (R() - .5) * b.spread / b.n;
      if (bi === 0 && Math.abs(x + 2) < 18 && R() < .7) continue;  // keep a gap behind the station
      const z = b.z[0] + (b.z[1] - b.z[0]) * R();
      const w = b.w[0] + R() * (b.w[1] - b.w[0]), h = b.h[0] + R() * (b.h[1] - b.h[0]);
      env.add(ruin(x, z, w, h, w * (.4 + R() * .5), facades[(R() * facades.length) | 0], 100 + bi * 50 + i, (R() - .5) * .5));
    }
  });
  // a few landmarks: a water tower, two chimneys, a gutted gas holder frame
  const dark = mat({ color: '#7d7470' });
  const tower = new THREE.Group(); tower.position.set(46, 0, -128); env.add(tower);
  [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 30, 6), dark); l.position.set(x, 15, z); tower.add(l); });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6, 20), dark); tank.position.y = 33; tower.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 20), dark); cap.position.y = 37.3; tower.add(cap);
  [[-120, -240, 70], [-100, -250, 54]].forEach(([x, z, h]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, h, 14), mat({ color: '#93776a' })); c.position.set(x, h / 2, z); env.add(c); });
  const holder = new THREE.Group(); holder.position.set(150, 0, -210); env.add(holder);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, p = new THREE.Mesh(new THREE.BoxGeometry(.8, 34, .8), dark); p.position.set(Math.cos(a) * 18, 17, Math.sin(a) * 18); holder.add(p); }
  [10, 22, 33].forEach(y => { const r = new THREE.Mesh(new THREE.TorusGeometry(18, .35, 4, 40), dark); r.rotation.x = Math.PI / 2; r.position.y = y; holder.add(r); });
  // rubble heaps and broken wall stubs near the lot
  const rub = mat({ color: '#a39784' });
  for (let i = 0; i < 18; i++) {
    const x = (R() - .5) * 140, z = -30 - R() * 30;
    if (Math.abs(x) < 16) continue;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rub);
    m.scale.set(2 + R() * 4, .8 + R() * 1.6, 2 + R() * 3); m.position.set(x, 0, z); m.rotation.y = R() * 3; env.add(m);
  }
  [[-34, -24, 9, 4], [30, -28, 12, 5.5], [-52, -40, 7, 6]].forEach(([x, z, w, h], i) => env.add(ruin(x, z, w, h, .5, facades[i], 300 + i, (R() - .5) * .6)));

  // scrub, weeds and a tumbleweed
  const bushTex = [blobTexture(1, ['#6f7f63', '#8d9a78', '#a3a77e']), blobTexture(2, ['#7d8a5c', '#99a274', '#b5b07e']), blobTexture(3, ['#8a7a58', '#a8946a', '#c2ad7e'])];
  const bushMats = bushTex.map(t => new THREE.SpriteMaterial({ map: t, fog: true, transparent: true, alphaTest: .05 }));
  const bushes = [];
  const R2 = rng(77);
  for (let i = 0; i < 220; i++) {
    const a = R2() * Math.PI * 2, d = 17 + Math.pow(R2(), 1.4) * 70;
    const x = -3 + Math.cos(a) * d * 1.3, z = 2 + Math.sin(a) * d;
    if (z > -22 && z < -12) continue;
    if (z > 26 && R2() < .6) continue;
    const s = new THREE.Sprite(bushMats[(R2() * 3) | 0]);
    const k = .7 + R2() * 1.3;
    s.scale.set(k * 1.5, k, 1); s.position.set(x, k * .42, z); env.add(s); bushes.push(s);
  }
  {
    const R3 = rng(9), pts = [];
    for (let i = 0; i < 160; i++) {
      const a = new THREE.Vector3().randomDirection().multiplyScalar(.35 + R3() * .2);
      const b = a.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(.25 + R3() * .2)).setLength(.3 + R3() * .25);
      pts.push(a, b);
    }
    const tw = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#9a7a4c' }));
    tw.position.set(-10.8, .5, 2.2); env.add(tw);
  }

  // power line along the road behind the station
  const poleM = mat({ color: '#7a6e64' });
  const wireM = new THREE.MeshBasicMaterial({ color: '#3a3532', fog: true });
  const tops = [];
  for (let x = -150; x <= 150; x += 34) {
    const g = new THREE.Group(); g.position.set(x, 0, -22); env.add(g);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.13, .17, 8.5, 8), poleM); p.position.y = 4.25; p.castShadow = true; g.add(p);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, 2.0), poleM); bar.position.y = 7.9; g.add(bar);
    tops.push(x);
  }
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-.8, .8]) {
    const a = new THREE.Vector3(tops[i], 7.95, -22 + off), b = new THREE.Vector3(tops[i + 1], 7.95, -22 + off);
    const mid = a.clone().lerp(b, .5); mid.y -= 1.2;
    env.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 20, .025, 4), wireM));
  }
  {
    const a = new THREE.Vector3(tops[5], 7.95, -21.2), b = new THREE.Vector3(10.6, 4.9, -5.8);
    const mid = a.clone().lerp(b, .5); mid.y -= 1.6;
    env.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 24, .022, 4), wireM));
  }

  // apply a blended look (see looks.js)
  const tmp = new THREE.Color();
  function apply(L) {
    skyU.top.value.copy(L.skyTop); skyU.mid.value.copy(L.skyMid); skyU.low.value.copy(L.skyLow);
    skyU.glow.value.copy(L.glow); skyU.cloud.value.copy(L.cloud); skyU.sunDir.value.copy(L.sunDir);
    skyU.sunGlow.value = L.sunGlow; skyU.sunDisc.value = L.sunDisc; skyU.cloudAmt.value = L.cloudAmt;
    skyU.stars.value = L.stars; skyU.moon.value = L.moon;
    hemi.color.copy(L.sky); hemi.groundColor.copy(L.ground); hemi.intensity = L.hemiI;
    sun.color.copy(L.sun); sun.intensity = L.sunI;
    // keep the shadow-casting light above the ground even at dawn/dusk
    const d = L.sunDir; sun.position.set(d.x, Math.max(d.y, .16), d.z).normalize().multiplyScalar(60);
    scene.fog.color.copy(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
    scene.background.copy(L.paper);
    // scrub darkens with the light
    const k = Math.min(1, .25 + L.hemiI * .5 + L.sunI * .12);
    tmp.setScalar(k);
    bushMats.forEach(m => m.color.copy(tmp));
  }
  return { env, sun, hemi, sky, apply };
}
