// The Meridian station, modelled in metres. Ground is y=0, the shop faces +z,
// the canopy reaches out to the left (-x) over the pump island.
import * as THREE from 'three';
import { canvas, toTex, paint, peel, streaks, grimeUp, chips, text, grain, reseed, rr } from './tex.js';

const C = {
  wall: '#ebdfc3', wallSide: '#e2d3b2', ox: '#9a3b2f', oxd: '#6e2a22', cream: '#efe3c4', mint: '#8fb9a4',
  frame: '#6f7f78', pump: '#efe6cf', pumpred: '#a6402f', rust: '#8b4a2a', yellow: '#d8b13e', steel: '#7b766e'
};
const F = { script: "$ 'Shrikhand', cursive", sans: "700 $ 'Josefin Sans', sans-serif", mono: "700 $ 'Courier Prime', monospace", disp: "$ 'Righteous', sans-serif" };

let gradientMap;
export function toonRamp() {
  if (gradientMap) return gradientMap;
  const d = new Uint8Array([105, 165, 215, 255]);
  gradientMap = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat);
  gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.needsUpdate = true;
  return gradientMap;
}
export function mat(opts) {
  return new THREE.MeshToonMaterial({ gradientMap: toonRamp(), ...opts });
}
function plainTex(color, w = 256, h = 256, o = {}) {
  const [c, g] = canvas(w, h); paint(g, w, h, color, { strokes: 90, ...o }); return toTex(c, { wrap: true });
}

// a vertical strip that follows a 2D outline (x,z), u measured in metres
function ribbon(pts, y0, y1, closed = false) {
  const p = closed ? [...pts, pts[0]] : pts;
  const pos = [], uv = [], idx = [];
  let u = 0;
  p.forEach((q, i) => {
    if (i) u += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]);
    pos.push(q[0], y0, q[1], q[0], y1, q[1]);
    uv.push(u, 0, u, 1);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function roundedOutline(x0, z0, x1, z1, rl, rr_ = 0, seg = 10) {
  // rounded on the left (x0) corners only, clockwise seen from above
  const pts = [];
  const arc = (cx, cz, r, a0, a1) => { for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  pts.push([x1, z1]);                       // front right
  arc(x0 + rl, z1 - rl, rl, Math.PI / 2, Math.PI);       // front left
  arc(x0 + rl, z0 + rl, rl, Math.PI, Math.PI * 1.5);     // back left
  pts.push([x1, z0]);                       // back right
  return pts;
}
function box(w, h, d, m, x, y, z, parent, shadow = true) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z); b.castShadow = shadow; b.receiveShadow = true;
  parent.add(b); return b;
}
function cyl(rt, rb, h, m, x, y, z, parent, seg = 20) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; parent.add(c); return c;
}
function planeTex(w, h, tex, x, y, z, parent, o = {}) {
  const m = mat({ map: tex, transparent: !!o.alpha, alphaTest: o.alpha ? .4 : 0, side: o.double ? THREE.DoubleSide : THREE.FrontSide, ...(o.mat || {}) });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.position.set(x, y, z); p.receiveShadow = true; p.castShadow = !!o.cast;
  parent.add(p); return p;
}

// ------------------------------------------------------------------ textures
function wallTexture(w, h, base, seed) {
  reseed(seed);
  const [c, g] = canvas(w, h);
  paint(g, w, h, base, { strokes: 520, dir: Math.PI / 2, len: [30, 120], width: [8, 26], vary: .07, alpha: .14 });
  peel(g, w, h, 34, '#cbb898', 'rgba(130,104,76,.55)', [0, .05, 1, .95]);
  streaks(g, w, h, 26, '#8b4a2a', 0, .5);
  streaks(g, w, h, 12, '#6a5a48', 0, .35, [.05, .15]);
  grimeUp(g, w, h, .45);
  return toTex(c);
}
function fasciaTexture() {
  reseed(5);
  const w = 1024, h = 128, [c, g] = canvas(w, h);
  paint(g, w, h, C.ox, { strokes: 260, len: [80, 260], width: [6, 16], vary: .1, alpha: .2 });
  g.fillStyle = '#ead9b6'; g.fillRect(0, h * .36, w, h * .2);
  g.fillStyle = '#c9705e'; g.fillRect(0, 0, w, h * .06);
  g.fillStyle = C.oxd; g.fillRect(0, h * .88, w, h * .12);
  chips(g, w, h, 70, '#d5c4a2');
  streaks(g, w, h, 30, '#5e2a1f', h * .56, .44, [.15, .35]);
  grain(g, w, h, .06);
  return toTex(c, { wrap: true });
}
function undersideTexture() {
  reseed(9);
  const w = 1024, h = 1024, [c, g] = canvas(w, h);
  paint(g, w, h, '#d6cbb1', { strokes: 300, len: [60, 200], width: [10, 30], vary: .06 });
  g.strokeStyle = 'rgba(120,104,80,.45)'; g.lineWidth = 3;
  for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let i = 0; i < 9; i++) {   // water stains
    const x = rr(0, w), y = rr(0, h), r = rr(30, 110);
    const gr = g.createRadialGradient(x, y, r * .3, x, y, r);
    gr.addColorStop(0, 'rgba(120,96,64,.08)'); gr.addColorStop(.85, 'rgba(120,90,60,.2)'); gr.addColorStop(1, 'rgba(120,90,60,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * .7, rr(0, 3), 0, 7); g.fill();
  }
  return toTex(c, { wrap: true });
}
function glassTexture(w, h, kind, lit = false) {
  reseed(kind.length * 7);
  const [c, g] = canvas(w, h);
  if (lit) {
    const gr = g.createRadialGradient(w * .5, h * .2, 0, w * .5, h * .4, Math.max(w, h) * .8);
    gr.addColorStop(0, '#fff1cf'); gr.addColorStop(.5, '#f6c886'); gr.addColorStop(1, '#b9824e');
    g.fillStyle = gr;
  } else {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#8aa7b5'); gr.addColorStop(.45, '#4f6779'); gr.addColorStop(1, '#2f4250');
    g.fillStyle = gr;
  }
  g.fillRect(0, 0, w, h);
  // dim interior: shelves, a cooler, a poster
  g.globalAlpha = .55;
  g.fillStyle = '#2c343a';
  for (let y = h * .45; y < h; y += h * .22) g.fillRect(w * .04, y, w * .92, h * .02);
  const cols = ['#a36b45', '#c9b27a', '#8a4b3a', '#6a9884', '#d9a441'];
  for (let i = 0; i < 26; i++) { g.fillStyle = cols[i % 5]; const x = rr(.05, .9) * w, y = (Math.floor(rr(2, 4.5)) * .22 + .45 - .07) * h; g.fillRect(x, y, w * .025, h * .07); }
  if (kind === 'right') { g.fillStyle = '#d9a441'; g.fillRect(w * .72, h * .12, w * .14, h * .32); g.fillStyle = C.ox; g.beginPath(); g.arc(w * .79, h * .24, w * .035, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // reflections
  g.fillStyle = lit ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,.14)';
  g.beginPath(); g.moveTo(0, h); g.lineTo(w * .5, 0); g.lineTo(w * .66, 0); g.lineTo(w * .16, h); g.fill();
  g.fillStyle = lit ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,.08)';
  g.beginPath(); g.moveTo(w * .7, h); g.lineTo(w, h * .4); g.lineTo(w, h * .55); g.lineTo(w * .78, h); g.fill();
  if (kind === 'right') {
    const lc = lit ? '#3f6d66' : '#c4e6df';
    text(g, 'WE HAVE', w * .3, h * .3, { font: F.sans, size: h * .09, color: lc, alpha: .95 });
    text(g, 'Ice Cold', w * .3, h * .52, { font: F.script, size: h * .19, color: lc });
    text(g, 'DRINKS', w * .3, h * .68, { font: F.sans, size: h * .1, color: lc, spacing: h * .02 });
    g.strokeStyle = 'rgba(240,248,250,.85)'; g.lineWidth = 2;  // cracked pane
    const cx = w * .9, cy = h * .1;
    [[-60, 50], [30, 70], [-80, 10], [50, 20]].forEach(([dx, dy]) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * .4, cy + dy * .5); g.lineTo(cx + dx, cy + dy); g.stroke(); });
  }
  if (kind === 'left') { // plywood over one pane
    g.fillStyle = '#b89a6c'; g.fillRect(0, h * .5, w * .48, h * .5);
    g.strokeStyle = '#8c7350'; g.lineWidth = 2;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, h * .5 + i * h * .083); g.lineTo(w * .48, h * .5 + i * h * .083); g.stroke(); }
    g.fillStyle = '#555'; [[.03, .53], [.44, .53], [.03, .96], [.44, .96]].forEach(([a, b]) => { g.beginPath(); g.arc(a * w, b * h, 3, 0, 7); g.fill(); });
  }
  grain(g, w, h, .04);
  return toTex(c);
}
function decal(w, h, draw) {
  const [c, g] = canvas(w, h); draw(g, w, h); return toTex(c);
}

// ------------------------------------------------------------------ build
export function buildStation() {
  const root = new THREE.Group();
  const anim = { neon: [], tubes: [], dangle: null, hang: null, closed: null, glass: [], spill: [], lampGlow: [], signs: [], lights: {} };

  const fascia = fasciaTexture();
  const oxM = mat({ map: plainTex(C.ox, 256, 256, { vary: .12 }) });
  const oxdM = mat({ color: C.oxd });
  const frameM = mat({ map: plainTex(C.frame) });
  const creamM = mat({ map: plainTex('#e8dcbf') });
  const steelM = mat({ map: plainTex(C.steel) });
  const darkM = mat({ color: '#3a3532' });
  const concreteM = mat({ map: plainTex('#d9cfb9', 256, 256, { vary: .06 }) });

  // ---------------- shop
  const shop = new THREE.Group(); root.add(shop);
  const W0 = 1, W1 = 11, H = 4.2, D0 = -6;
  const front = new THREE.Shape();
  front.moveTo(W0, 0); front.lineTo(W1, 0); front.lineTo(W1, H); front.lineTo(W0, H); front.closePath();
  const holes = { left: [1.9, 1.0, 4.3, 2.9], door: [5.0, .12, 6.6, 3.0], right: [7.2, 1.0, 10.6, 2.9] };
  for (const [a, b, c2, d] of Object.values(holes)) {
    const p = new THREE.Path(); p.moveTo(a, b); p.lineTo(a, d); p.lineTo(c2, d); p.lineTo(c2, b); p.closePath(); front.holes.push(p);
  }
  const frontTex = wallTexture(1536, 640, C.wall, 11);
  frontTex.repeat.set(1 / (W1 - W0), 1 / H); frontTex.offset.set(-W0 / (W1 - W0), 0);
  const fw = new THREE.Mesh(new THREE.ExtrudeGeometry(front, { depth: .3, bevelEnabled: false }), [mat({ map: frontTex }), mat({ color: '#d9caa8' })]);
  fw.position.z = -.3; fw.castShadow = fw.receiveShadow = true; shop.add(fw);
  // side walls + back
  const sideTex = wallTexture(900, 640, C.wallSide, 12);
  const sideM = mat({ map: sideTex });
  const lw = box(.3, H, -D0 - .3, sideM, W0 + .15, H / 2, D0 / 2 - .15, shop);
  lw.material = [sideM, sideM, creamM, creamM, sideM, sideM];
  box(.3, H, -D0, mat({ color: '#cdbd9c' }), W1 - .15, H / 2, D0 / 2, shop);
  box(W1 - W0, H, .3, mat({ color: '#cdbd9c' }), (W0 + W1) / 2, H / 2, D0 + .15, shop);
  // interior darkness behind the openings
  box(W1 - W0 - .6, H - .2, 1.2, mat({ color: '#2e3438' }), (W0 + W1) / 2, H / 2, -1.0, shop, false);
  // glass + frames
  const glass = (k, [a, b, c2, d]) => {
    const hh = Math.round(512 * (d - b) / (c2 - a));
    const t = glassTexture(512, hh, k), tl = glassTexture(512, hh, k, true);
    const p = planeTex(c2 - a, d - b, t, (a + c2) / 2, (b + d) / 2, -.2, shop, { mat: { emissive: '#ffffff', emissiveMap: tl, emissiveIntensity: 0 } });
    anim.glass.push(p.material);
    const fm = frameM, th = .09;
    box(c2 - a + th, th, .14, fm, (a + c2) / 2, d, -.16, shop);
    box(c2 - a + th, th, .14, fm, (a + c2) / 2, b, -.16, shop);
    box(th, d - b, .14, fm, a, (b + d) / 2, -.16, shop);
    box(th, d - b, .14, fm, c2, (b + d) / 2, -.16, shop);
    return p;
  };
  glass('left', holes.left); glass('right', holes.right);
  box(.07, 1.9, .1, frameM, 3.1, 1.95, -.16, shop); box(2.4, .07, .1, frameM, 3.1, 1.95, -.16, shop);
  box(.07, 1.9, .1, frameM, 8.9, 1.95, -.16, shop);
  // sills
  box(2.6, .1, .32, creamM, 3.1, .95, .06, shop); box(3.6, .1, .32, creamM, 8.9, .95, .06, shop);
  // door: two glazed leaves, push bars, CLOSED card
  const doorT = glassTexture(256, 480, 'door'), doorL = glassTexture(256, 480, 'door', true);
  anim.glass.push(planeTex(1.6, 2.88, doorT, 5.8, 1.56, -.24, shop, { mat: { emissive: '#ffffff', emissiveMap: doorL, emissiveIntensity: 0 } }).material);
  [[5.0, 1.56], [6.6, 1.56], [5.8, 1.56]].forEach(([x]) => box(.1, 2.9, .12, frameM, x, 1.56, -.2, shop));
  box(1.7, .1, .12, frameM, 5.8, 3.0, -.2, shop); box(1.6, .5, .1, frameM, 5.8, .37, -.21, shop);
  box(.05, .5, .05, steelM, 5.65, 1.6, -.12, shop); box(.05, .5, .05, steelM, 5.95, 1.6, -.12, shop);
  const closedT = decal(256, 140, (g, w, h) => { g.fillStyle = '#f1e6c8'; g.fillRect(0, 0, w, h); g.strokeStyle = C.ox; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); text(g, 'CLOSED', w / 2, h * .66, { font: F.sans, size: 54, color: C.ox }); grain(g, w, h, .05); });
  const closed = new THREE.Group(); closed.position.set(5.4, 2.62, -.13); shop.add(closed);
  planeTex(.5, .28, closedT, 0, -.2, 0, closed);
  anim.closed = closed;
  box(2.0, .14, .9, concreteM, 5.8, .07, .3, shop);   // step
  // plinth band
  const plinthT = decal(1024, 64, (g, w, h) => { paint(g, w, h, C.ox, { strokes: 120 }); chips(g, w, h, 40, '#bba98c'); grain(g, w, h, .05); });
  plinthT.wrapS = THREE.RepeatWrapping;
  const plinthM = mat({ map: plinthT });
  box(W1 - W0, .34, .06, plinthM, (W0 + W1) / 2, .17, .03, shop);
  box(.06, .34, -D0, plinthM, W0 - .03, .17, D0 / 2, shop);
  // mint column on the corner
  const tileT = decal(256, 512, (g, w, h) => { paint(g, w, h, C.mint, { strokes: 60, vary: .1 }); g.strokeStyle = 'rgba(70,110,95,.55)'; g.lineWidth = 3; for (let y = 0; y < h; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } grimeUp(g, w, h, .3); });
  cyl(.3, .3, H + .1, mat({ map: tileT }), W0, (H + .1) / 2, .05, shop, 28);
  cyl(.38, .38, .3, mat({ color: '#6a9884' }), W0, .15, .05, shop, 28);
  // roof slab + fascia + cap
  box(10.6, .2, 6.6, mat({ color: '#b9ab90' }), 6, H + .05, -2.95, shop);
  const roofOutline = [[.7, .35], [11.3, .35], [11.3, -6.3], [.7, -6.3]];
  const fasT = fascia.clone(); fasT.needsUpdate = true; fasT.repeat.set(1 / 4, 1);
  const fasM = mat({ map: fasT, side: THREE.DoubleSide });
  const roofF = new THREE.Mesh(ribbon(roofOutline, H, H + .62, true), fasM); roofF.castShadow = true; shop.add(roofF);
  box(10.62, .05, .05, mat({ color: '#efe1c2' }), 6, H + .64, .35, shop);
  // rust under the fascia: a shallow shadow lip
  box(10.6, .06, .3, oxdM, 6, H - .02, .22, shop);
  // painted lettering
  const srT = decal(1024, 120, (g, w, h) => { text(g, 'SERVICE & REPAIRS', w / 2, h * .74, { font: F.sans, size: 80, color: '#3d3330', spacing: 14, alpha: .85 }); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 30; i++) { g.fillRect(rr(0, w), rr(0, h), rr(6, 30), rr(4, 14)); } });
  planeTex(3.6, .42, srT, 8.9, 3.45, .005, shop, { alpha: true });
  // gooseneck lamps
  const lampM = mat({ color: '#4a4a46' }), shadeM = mat({ color: '#5d6b62' });
  [3.1, 8.9].forEach(x => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 4.05, 0), new THREE.Vector3(x, 4.0, .35), new THREE.Vector3(x, 3.75, .55)]);
    const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, .03, 6), lampM); t.castShadow = true; shop.add(t);
    const s = new THREE.Mesh(new THREE.ConeGeometry(.2, .18, 16, 1, true), shadeM); s.position.set(x, 3.68, .58); s.material.side = THREE.DoubleSide; shop.add(s);
    const gm = new THREE.MeshBasicMaterial({ color: '#000000' });
    const gd = new THREE.Mesh(new THREE.CircleGeometry(.17, 16), gm); gd.rotation.x = Math.PI / 2; gd.position.set(x, 3.6, .58); shop.add(gd);
    anim.lampGlow.push(gm);
  });
  // roof vent + billboards
  box(1.2, .5, .9, mat({ color: '#d9ccb0' }), 9.6, H + .45, -2.5, shop);
  const bill1 = decal(1024, 512, (g, w, h) => {
    paint(g, w, h, '#2f5a6e', { strokes: 200, vary: .08 });
    g.fillStyle = '#e9b44c'; g.beginPath(); g.ellipse(w * .5, h * .42, w * .34, h * .28, 0, 0, 7); g.fill();
    text(g, 'Bluebird', w * .5, h * .5, { font: F.script, size: 150, color: '#2f5a6e' });
    text(g, 'MOTOR OIL', w * .5, h * .86, { font: F.sans, size: 92, color: '#f1e6c8', spacing: 16 });
    streaks(g, w, h, 30, '#5e3a20', 0, .9, [.1, .3]); peel(g, w, h, 30, '#e2d6b8', 'rgba(90,70,50,.4)'); grain(g, w, h, .07);
  });
  const bill2 = decal(1024, 512, (g, w, h) => {
    paint(g, w, h, '#efe3c4', { strokes: 200, vary: .06 });
    g.fillStyle = C.ox; g.fillRect(0, 0, w, h * .18); g.fillRect(0, h * .82, w, h * .18);
    text(g, 'TYRES', w * .5, h * .5, { font: F.disp, size: 170, color: C.oxd });
    text(g, 'BATTERIES · LUBE', w * .5, h * .72, { font: F.sans, size: 64, color: '#3d3330', spacing: 6 });
    streaks(g, w, h, 30, '#7b4a2a', h * .18, .7, [.1, .3]); peel(g, w, h, 26, '#cbb898', 'rgba(90,70,50,.4)'); grain(g, w, h, .07);
  });
  const board = (t, x, rot) => {
    const gr = new THREE.Group(); gr.position.set(x, H + .2, -1.2); gr.rotation.y = rot; shop.add(gr);
    const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, .1), [steelM, steelM, steelM, steelM, mat({ map: t }), steelM]);
    b.position.y = 1.9; b.castShadow = true; gr.add(b);
    box(.12, 1.4, .12, steelM, -1.1, .7, -.1, gr); box(.12, 1.4, .12, steelM, 1.1, .7, -.1, gr);
    box(3.2, .08, .08, steelM, 0, 1.08, -.06, gr);
  };
  board(bill1, 3.4, .06); board(bill2, 7.1, -.05);

  // ---------------- canopy
  const can = new THREE.Group(); root.add(can);
  const cy0 = 4.75, cy1 = 5.5;
  const outline = roundedOutline(-11.5, -4.4, 1.0, 3.4, 1.3);
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const capGeo = new THREE.ShapeGeometry(shape, 16);
  capGeo.rotateX(Math.PI / 2);                 // shape (x,z) lies flat, normal down
  const under = undersideTexture(); under.repeat.set(1 / 6, 1 / 6);
  const underM = mat({ map: under, side: THREE.DoubleSide });
  const bottom = new THREE.Mesh(capGeo, underM); bottom.position.y = cy0; bottom.receiveShadow = true; can.add(bottom);
  const top = new THREE.Mesh(capGeo.clone(), mat({ color: '#b6a98e', side: THREE.DoubleSide })); top.position.y = cy1; top.castShadow = true; can.add(top);
  const cf = fascia.clone(); cf.needsUpdate = true; cf.repeat.set(1 / 4, 1);
  const canF = new THREE.Mesh(ribbon(outline, cy0, cy1, true), mat({ map: cf, side: THREE.DoubleSide }));
  canF.castShadow = true; can.add(canF);
  // fixtures
  const fixM = mat({ color: '#9c9585' });
  [[-9.6, 1.2], [-6.2, 1.2], [-2.8, 1.2], [-9.6, -2.2], [-6.2, -2.2], [-2.8, -2.2]].forEach(([x, z], i) => {
    box(2.2, .1, .3, fixM, x, cy0 - .05, z, can, false);
    const tm = new THREE.MeshBasicMaterial({ color: '#f4f1e6' });
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.05, .05, .14), tm); t.position.set(x, cy0 - .12, z); can.add(t);
    anim.tubes.push(tm);
  });
  // a broken fixture hanging off its wires near the shop
  const dangle = new THREE.Group(); dangle.position.set(-.6, cy0, 2.4); can.add(dangle);
  const wireM = new THREE.LineBasicMaterial({ color: '#3a3632' });
  const wireG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.5, 0, 0), new THREE.Vector3(-.6, -.6, 0), new THREE.Vector3(.5, 0, 0), new THREE.Vector3(.55, -.9, 0)]);
  dangle.add(new THREE.LineSegments(wireG, wireM));
  const df = box(1.4, .08, .24, fixM, 0, -.75, 0, dangle); df.rotation.z = .25;
  const dtm = new THREE.MeshBasicMaterial({ color: '#d8d3c4' });
  const dt = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .1), dtm); dt.position.set(-.15, -.8, 0); dt.rotation.z = .25; dangle.add(dt);
  anim.dangle = dangle;
  // columns
  const colT = decal(128, 512, (g, w, h) => { paint(g, w, h, C.ox, { strokes: 60, dir: Math.PI / 2 }); chips(g, w, h, 30, '#c9a283'); streaks(g, w, h, 10, '#5e2a1f', 0, .6, [.2, .4]); grimeUp(g, w, h, .35); });
  const colM = mat({ map: colT });
  [-8.7, -2.2].forEach(x => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, cy0 - .2, 4, 1), colM);
    c.rotation.y = Math.PI / 4; c.position.set(x, .2 + (cy0 - .2) / 2, -.3); c.castShadow = c.receiveShadow = true; can.add(c);
    box(.6, .06, .6, steelM, x, .25, -.3, can);
  });
  // brand letters along the front edge
  const letters = 'MERIDIAN', lx0 = -9.9, lstep = 1.1;
  [...letters].forEach((ch, i) => {
    const x = lx0 + i * lstep;
    box(.06, .3, .06, steelM, x, cy1 + .15, 3.2, can);
    if (i === 3) return;                       // the missing I
    const lt = decal(256, 256, (g, w, h) => text(g, ch, w / 2, h * .8, { font: F.script, size: 220, color: C.ox, stroke: '#f3e6c8', sw: 14 }));
    const m = mat({ map: lt, transparent: true, alphaTest: .35, side: THREE.DoubleSide, emissive: '#ff6a4a', emissiveMap: lt, emissiveIntensity: 0 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), m);
    p.position.set(x, cy1 + .82, 3.22); p.castShadow = true;
    if (i === 6) { p.rotation.z = -.16; p.position.y -= .05; }
    can.add(p); anim.neon.push(m);
  });
  // a hanging board under the front edge
  const hangT = decal(512, 200, (g, w, h) => { paint(g, w, h, '#f1e6c8', { strokes: 80 }); g.strokeStyle = C.oxd; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); text(g, 'MECHANIC', w / 2, h * .48, { font: F.disp, size: 74, color: C.oxd }); text(g, 'ON DUTY', w / 2, h * .82, { font: F.sans, size: 46, color: '#3d3330', spacing: 8 }); streaks(g, w, h, 12, '#7b4a2a', 0, .8); grain(g, w, h, .06); });
  const hang = new THREE.Group(); hang.position.set(-1.0, cy0, 3.25); can.add(hang);
  const chainG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.55, 0, 0), new THREE.Vector3(-.55, -.45, 0), new THREE.Vector3(.55, 0, 0), new THREE.Vector3(.55, -.45, 0)]);
  hang.add(new THREE.LineSegments(chainG, wireM));
  const hb = new THREE.Mesh(new THREE.BoxGeometry(1.4, .55, .05), [creamM, creamM, creamM, creamM, mat({ map: hangT }), mat({ map: hangT })]);
  hb.position.y = -.72; hb.castShadow = true; hang.add(hb);
  anim.hang = hang;

  // ---------------- pump island + pumps
  const isl = new THREE.Shape();
  const ix0 = -10, ix1 = -1.0, iz0 = -1.2, iz1 = .7, ir = .5;
  isl.moveTo(ix0 + ir, iz0); isl.lineTo(ix1 - ir, iz0); isl.quadraticCurveTo(ix1, iz0, ix1, iz0 + ir); isl.lineTo(ix1, iz1 - ir); isl.quadraticCurveTo(ix1, iz1, ix1 - ir, iz1); isl.lineTo(ix0 + ir, iz1); isl.quadraticCurveTo(ix0, iz1, ix0, iz1 - ir); isl.lineTo(ix0, iz0 + ir); isl.quadraticCurveTo(ix0, iz0, ix0 + ir, iz0);
  const curbT = decal(512, 64, (g, w, h) => { paint(g, w, h, '#bdb19a', { strokes: 60 }); g.fillStyle = 'rgba(217,180,74,.7)'; for (let x = 0; x < w; x += 64) g.fillRect(x + 8, 8, 32, h - 16); chips(g, w, h, 20, '#9c917c'); grain(g, w, h, .06); });
  curbT.wrapS = curbT.wrapT = THREE.RepeatWrapping; curbT.repeat.set(.5, 4);
  const islG = new THREE.ExtrudeGeometry(isl, { depth: .24, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2 });
  islG.rotateX(Math.PI / 2); islG.translate(0, .27, 0);
  const island = new THREE.Mesh(islG, [mat({ map: plainTex('#e0d7c3') }), mat({ map: curbT })]);
  island.castShadow = island.receiveShadow = true; can.add(island);

  function pumpFace(label, cracked) {
    return decal(320, 740, (g, w, h) => {
      paint(g, w, h, C.pump, { strokes: 120, dir: Math.PI / 2, vary: .06 });
      g.fillStyle = C.pumpred; g.fillRect(0, h * .66, w, h * .34);
      g.fillStyle = '#f1e6c9'; g.fillRect(0, h * .655, w, h * .018);
      // dial window
      g.fillStyle = '#3f4a4c'; g.beginPath(); g.roundRect(w * .1, h * .1, w * .8, h * .27, 18); g.fill();
      g.fillStyle = '#ddd6c2'; g.beginPath(); g.roundRect(w * .15, h * .12, w * .7, h * .23, 12); g.fill();
      ['0472', '1936'].forEach((d, k) => {
        const y = h * (.165 + k * .1);
        g.fillStyle = '#f6f1e2'; g.fillRect(w * .22, y - h * .035, w * .56, h * .06);
        g.strokeStyle = '#7b746a'; g.lineWidth = 2; g.strokeRect(w * .22, y - h * .035, w * .56, h * .06);
        text(g, d.split('').join(' '), w / 2, y + h * .016, { font: F.mono, size: 34, color: '#333' });
      });
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(w * .17, h * .13); g.lineTo(w * .4, h * .13); g.lineTo(w * .25, h * .34); g.lineTo(w * .17, h * .34); g.fill();
      if (cracked) { g.strokeStyle = 'rgba(255,255,250,.95)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w * .3, h * .14); g.lineTo(w * .44, h * .2); g.lineTo(w * .4, h * .25); g.lineTo(w * .6, h * .3); g.moveTo(w * .44, h * .2); g.lineTo(w * .62, h * .16); g.stroke(); }
      g.fillStyle = '#f6efdd'; g.beginPath(); g.roundRect(w * .16, h * .43, w * .68, h * .09, 10); g.fill();
      g.strokeStyle = '#8f8576'; g.lineWidth = 3; g.stroke();
      text(g, label, w / 2, h * .495, { font: F.sans, size: 40, color: '#2f2a26', spacing: 4 });
      // sun emblem
      g.fillStyle = '#f1e6c9'; g.beginPath(); g.arc(w / 2, h * .8, w * .2, 0, 7); g.fill();
      g.fillStyle = '#d9a03c'; g.beginPath(); g.arc(w / 2, h * .82, w * .14, Math.PI, 0); g.fill();
      g.strokeStyle = C.pumpred; g.lineWidth = 6; g.beginPath(); g.moveTo(w * .31, h * .822); g.lineTo(w * .69, h * .822); g.stroke();
      chips(g, w, h, 18, '#5e2a1f', [0, .66, 1, 1]);
      streaks(g, w, h, 10, '#7b3a22', h * .66, .34, [.2, .4]);
      grimeUp(g, w, h, .4);
    });
  }
  function pump(x, label, opts) {
    const gr = new THREE.Group(); gr.position.set(x, .3, -.25); can.add(gr);
    const pw = .82, ph = 1.9, pr = .26, pd = .56;
    const s = new THREE.Shape();
    s.moveTo(-pw / 2, 0); s.lineTo(pw / 2, 0); s.lineTo(pw / 2, ph - pr); s.quadraticCurveTo(pw / 2, ph, pw / 2 - pr, ph); s.lineTo(-pw / 2 + pr, ph); s.quadraticCurveTo(-pw / 2, ph, -pw / 2, ph - pr); s.closePath();
    const t = pumpFace(label, opts.cracked); t.repeat.set(1 / pw, 1 / ph); t.offset.set(.5, 0);
    const sideT = decal(128, 256, (g, w, h) => { paint(g, w, h, '#e6dbc0', { strokes: 50, dir: Math.PI / 2 }); g.fillStyle = C.pumpred; g.fillRect(0, h * .66, w, h * .34); grimeUp(g, w, h, .4); });
    sideT.wrapS = sideT.wrapT = THREE.RepeatWrapping; sideT.repeat.set(1, 1 / ph);
    const geo = new THREE.ExtrudeGeometry(s, { depth: pd, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 10 });
    geo.translate(0, 0, -pd / 2);
    const body = new THREE.Mesh(geo, [mat({ map: t }), mat({ map: sideT })]);
    body.castShadow = body.receiveShadow = true; gr.add(body);
    box(pw + .12, .08, pd + .12, mat({ color: '#77736b' }), 0, .04, 0, gr);
    // globe on top (one smashed)
    if (opts.globe) {
      const gm = mat({ color: '#f6efdc', emissive: '#ffd79a', emissiveIntensity: 0 }); anim.signs.push(gm);
      const glb = new THREE.Mesh(new THREE.SphereGeometry(.3, 24, 16), gm); glb.scale.set(1, .85, .55); glb.position.y = ph + .36; glb.castShadow = true; gr.add(glb);
      const gt = decal(128, 128, (g, w, h) => { g.fillStyle = C.ox; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#e8962f'; g.beginPath(); g.arc(64, 74, 34, Math.PI, 0); g.fill(); g.fillStyle = '#f3e6c8'; g.fillRect(14, 74, 100, 16); });
      planeTex(.36, .36, gt, 0, ph + .36, .17, gr, { alpha: false });
    }
    cyl(.12, .14, .1, steelM, 0, ph + .05, 0, gr);
    // holster + hose
    box(.12, .34, .14, steelM, pw / 2 + .08, 1.15, 0, gr);
    const hoseM = mat({ color: '#262422' });
    const pts = opts.hose
      ? [[pw / 2 + .1, 1.0, 0], [pw / 2 + .35, .5, .2], [pw / 2 + .1, .05, .45], [-.1, .02, .55], [-.3, .2, .4], [pw / 2 + .08, 1.35, .05]]
      : [[pw / 2 + .1, 1.0, 0], [pw / 2 + .2, .8, .05], [pw / 2 + .16, .6, .08]];
    const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, .035, 8), hoseM);
    hose.castShadow = true; gr.add(hose);
    if (opts.hose) { const n = box(.07, .26, .07, darkM, pw / 2 + .08, 1.48, .05, gr); n.rotation.z = .5; }
    return gr;
  }
  pump(-6.6, 'REGULAR', { hose: true, globe: true });
  pump(-4.4, 'SUPER', { cracked: true, hose: false, globe: false });
  // oil-can rack
  const rack = new THREE.Group(); rack.position.set(-8.0, .3, .15); can.add(rack);
  [[-.25, 0], [.25, 0]].forEach(([x]) => box(.04, .9, .04, steelM, x, .45, 0, rack));
  box(.56, .03, .3, steelM, 0, .45, 0, rack); box(.56, .03, .3, steelM, 0, .85, 0, rack);
  ['#6a9884', '#c9903a', '#b35a4a', '#2f5a6e'].forEach((c, i) => cyl(.07, .07, .2, mat({ color: c }), -.18 + (i % 3) * .18, i < 3 ? .58 : .98, 0, rack, 12));

  // ---------------- props
  const props = new THREE.Group(); root.add(props);
  const drumT = (base) => decal(256, 256, (g, w, h) => { paint(g, w, h, base, { strokes: 80, dir: Math.PI / 2 }); g.fillStyle = 'rgba(0,0,0,.18)'; [.12, .5, .88].forEach(y => g.fillRect(0, y * h, w, 8)); streaks(g, w, h, 18, '#6b3a1e', 0, .9, [.2, .45]); chips(g, w, h, 20, '#5a3a24'); grimeUp(g, w, h, .4); });
  [[.0, 2.0, '#2f5a6e'], [.0, 1.25, C.ox], [-.75, 1.7, '#c9903a']].forEach(([x, z, c], i) => {
    const d = cyl(.3, .3, .9, mat({ map: drumT(c) }), x, .45, z, props, 20);
    if (i === 2) { d.rotation.z = Math.PI / 2; d.position.y = .3; d.rotation.y = .6; }
  });
  const tyreM = mat({ color: '#4d4743' });
  [0, 1, 2].forEach(i => { const t = new THREE.Mesh(new THREE.TorusGeometry(.34, .13, 10, 24), tyreM); t.rotation.x = Math.PI / 2; t.position.set(1.7, .13 + i * .26, .9); t.castShadow = true; props.add(t); });
  const lean = new THREE.Mesh(new THREE.TorusGeometry(.34, .13, 10, 24), tyreM); lean.position.set(2.3, .45, .18); lean.rotation.x = -.2; lean.castShadow = true; props.add(lean);
  // ice chest
  const iceT = decal(256, 128, (g, w, h) => { paint(g, w, h, '#f1ebdc', { strokes: 60 }); text(g, 'ICE', w / 2, h * .72, { font: F.disp, size: 84, color: '#2f5a6e' }); streaks(g, w, h, 10, '#8b4a2a', 0, .9); grimeUp(g, w, h, .4); });
  const ice = new THREE.Mesh(new THREE.BoxGeometry(1.2, .9, .65), [creamM, creamM, creamM, creamM, mat({ map: iceT }), creamM]);
  ice.position.set(4.3, .45, .5); ice.castShadow = ice.receiveShadow = true; props.add(ice);
  // rusty chair
  const chairM = mat({ color: '#7b4a32' });
  const chair = new THREE.Group(); chair.position.set(10.0, 0, .7); chair.rotation.y = -.5; props.add(chair);
  box(.5, .05, .48, chairM, 0, .48, 0, chair); box(.5, .5, .05, chairM, 0, .78, -.22, chair);
  [[-.22, -.2], [.22, -.2], [-.22, .2], [.22, .2]].forEach(([x, z]) => box(.04, .48, .04, chairM, x, .24, z, chair));
  // bollards
  [[11.6, 1.0], [11.6, -1.2]].forEach(([x, z]) => {
    cyl(.12, .12, 1.0, mat({ color: C.yellow }), x, .5, z, props, 14);
    cyl(.125, .125, .12, mat({ color: '#3d3a33' }), x, .72, z, props, 14);
  });
  // bucket knocked over on the island
  const bk = cyl(.16, .12, .3, steelM, -5.5, .45, .45, props, 14); bk.rotation.z = Math.PI / 2; bk.rotation.y = .4;

  // ---------------- pole sign
  const pole = new THREE.Group(); pole.position.set(-10.5, -1.0, -11); pole.rotation.y = -.5; root.add(pole);
  cyl(.13, .16, 9.2, steelM, 0, 4.6, 0, pole, 12);
  const discT = decal(512, 512, (g, w, h) => {
    g.fillStyle = C.ox; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
    g.fillStyle = '#efe3c4'; g.beginPath(); g.arc(256, 256, 220, 0, 7); g.fill();
    g.save(); g.beginPath(); g.rect(0, 0, w, 300); g.clip();
    g.fillStyle = '#e9b45a';
    for (let k = 0; k < 9; k++) { const a = Math.PI * (k + .5) / 9; g.beginPath(); g.moveTo(256, 300); g.lineTo(256 + Math.cos(a) * 210, 300 - Math.sin(a) * 210); g.lineTo(256 + Math.cos(a + .11) * 210, 300 - Math.sin(a + .11) * 210); g.fill(); }
    g.fillStyle = '#e8962f'; g.beginPath(); g.arc(256, 300, 110, 0, 7); g.fill(); g.restore();
    g.fillStyle = C.ox; g.fillRect(40, 300, 432, 96);
    text(g, 'Meridian', 256, 372, { font: F.script, size: 74, color: '#f3e6c8' });
    g.strokeStyle = '#7a6a52'; g.lineWidth = 3; g.beginPath(); g.moveTo(150, 70); g.lineTo(200, 160); g.lineTo(180, 220); g.lineTo(220, 290); g.stroke();
    streaks(g, w, h, 20, '#6b3a1e', 380, .3); grain(g, w, h, .06);
  });
  discT.center.set(.5, .5); discT.rotation = Math.PI / 2;
  const discM = mat({ map: discT, emissive: '#ffe2b0', emissiveMap: discT, emissiveIntensity: 0 });
  anim.signs.push(discM);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .2, 48), [mat({ color: C.oxd }), discM, discM]);
  disc.rotation.x = Math.PI / 2; disc.position.y = 8.6; disc.castShadow = true; pole.add(disc);
  disc.geometry.attributes.uv && fixDiscUV(disc.geometry);
  const priceT = decal(512, 380, (g, w, h) => {
    paint(g, w, h, '#f2ead6', { strokes: 70 }); g.strokeStyle = C.ox; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
    text(g, 'REGULAR', 40, 120, { font: F.sans, size: 46, color: '#3a302a', align: 'left' });
    text(g, 'SUPER', 40, 230, { font: F.sans, size: 46, color: '#3a302a', align: 'left' });
    text(g, '2 9', w - 40, 124, { font: F.mono, size: 76, color: C.ox, align: 'right' });
    text(g, '_ 4', w - 40, 234, { font: F.mono, size: 76, color: C.ox, align: 'right' });
    text(g, 'CENTS PER LITRE', w / 2, 330, { font: F.sans, size: 30, color: '#6b5e50', spacing: 6 });
    streaks(g, w, h, 14, '#7b4a2a', 0, .9); grain(g, w, h, .06);
  });
  const pb = new THREE.Group(); pb.position.set(0, 6.9, .22); pb.rotation.z = .05; pole.add(pb);
  const pbm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, .08), [steelM, steelM, steelM, steelM, mat({ map: priceT }), mat({ map: priceT })]);
  pbm.castShadow = true; pb.add(pbm);

  // ---------------- light sources (levels set per time of day in main.js)
  const L = anim.lights;
  const point = (color, x, y, z, dist, decay = 1.2) => { const p = new THREE.PointLight(color, 0, dist, decay); p.position.set(x, y, z); root.add(p); return p; };
  // window light: spots just outside each opening, aimed down and out, so they light the asphalt, not the wall
  const spot = (x, w) => { const sp = new THREE.SpotLight('#ffc27a', 0, 10, Math.min(1.1, .5 + w * .12), .7, 1.3); sp.position.set(x, 2.3, .25); sp.target.position.set(x + .6, 0, 3.4); root.add(sp, sp.target); return sp; };
  L.win = [spot(3.1, 2.4), spot(8.9, 3.4), spot(5.8, 1.6)];
  L.can = [point('#eef3e6', -7.6, 4.3, -.6, 13), point('#eef3e6', -3.8, 4.3, 1.4, 13)];
  L.lamps = [point('#ffcf8a', 3.1, 3.4, .9, 6, 1.6), point('#ffcf8a', 8.9, 3.4, .9, 6, 1.6)];
  L.neon = point('#ff5a3c', -6.0, 6.4, 3.8, 12, 1.4);
  L.pole = point('#ffdca8', -10.0, 7.6, -9.8, 9, 1.6);

  // light thrown through the windows onto the asphalt: soft trapezoids with mullion shadows
  function spillTex(bars) {
    const w = 256, h = 256, [c, g] = canvas(w, h);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.55, 'rgba(255,200,130,.45)'); gr.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    bars.forEach(b => { g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(b * w - 5, 0, 10, h); });
    g.fillStyle = 'rgba(0,0,0,.9)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
    g.globalCompositeOperation = 'source-over';
    const t = toTex(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function spill(x0, x1, len, spread, bars) {
    const geo = new THREE.BufferGeometry();
    const z0 = .08, z1 = z0 + len, sx = spread;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, .035, z0, x1, .035, z0, x1 + sx * 1.2, .035, z1, x0 - sx * .2, .035, z1], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    const m = new THREE.MeshBasicMaterial({ map: spillTex(bars), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 2; root.add(mesh); anim.spill.push(m);
  }
  spill(1.9, 4.3, 3.6, .9, [.5]);
  spill(5.0, 6.6, 4.4, .8, [.5]);
  spill(7.2, 10.6, 3.6, 1.0, [.5]);

  return { root, anim };
}

// CylinderGeometry caps get planar UVs centred at .5 already; flip the
// bottom cap so the lettering reads correctly from both faces.
function fixDiscUV(geo) {
  const uv = geo.attributes.uv, nrm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) if (nrm.getY(i) < -.5) uv.setX(i, 1 - uv.getX(i));
  uv.needsUpdate = true;
}
