// Painted textures, made on canvases at load. Every surface gets a gouache
// treatment: a flat base, translucent brush strokes, grain, and weathering.
import * as THREE from 'three';

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
let R = rng(42);
const rr = (a, b) => a + R() * (b - a);
export const pick = a => a[Math.floor(R() * a.length)];

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
export function toTex(c, { repeat, srgb = true, wrap = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (wrap || repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (repeat) t.repeat.set(...repeat);
  return t;
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

// flat base + directional brush strokes + speckle grain
export function paint(g, w, h, base, { strokes = 260, dir = 0, len = [40, 160], width = [6, 22], vary = .09, alpha = .16 } = {}) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < strokes; i++) {
    const x = rr(-20, w + 20), y = rr(-20, h + 20), L = rr(...len), a = dir + rr(-.15, .15);
    g.strokeStyle = shade(base, rr(-vary, vary));
    g.globalAlpha = rr(alpha * .4, alpha);
    g.lineWidth = rr(...width);
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * L * .5 + rr(-6, 6), y + Math.sin(a) * L * .5 + rr(-6, 6), x + Math.cos(a) * L, y + Math.sin(a) * L);
    g.stroke();
  }
  g.globalAlpha = 1;
  grain(g, w, h, .05);
}
export function grain(g, w, h, amt = .05) {
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const n = (R() - .5) * 255 * amt;
    p[i] += n; p[i + 1] += n; p[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}
function blob(g, x, y, rx, ry, jag = .3, n = 12) {
  g.beginPath();
  for (let k = 0; k <= n; k++) {
    const a = k / n * Math.PI * 2, m = 1 - jag + R() * jag;
    const px = x + Math.cos(a) * rx * m, py = y + Math.sin(a) * ry * m;
    k ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}
export function peel(g, w, h, n, under = '#c9b593', edge = 'rgba(120,96,70,.6)', area = [0, 0, 1, 1]) {
  for (let i = 0; i < n; i++) {
    const x = rr(area[0], area[2]) * w, y = rr(area[1], area[3]) * h, s = rr(8, 34) * (w / 1024);
    blob(g, x, y, s, s * rr(.4, .8), .45, 9);
    g.fillStyle = under; g.fill();
    g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke();
  }
}
export function streaks(g, w, h, n, color = '#8b4a2a', from = 0, maxLen = .45, a = [.08, .28]) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rr(0, w), L = rr(.05, maxLen) * h;
    const gr = g.createLinearGradient(0, from, 0, from + L);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.strokeStyle = gr; g.globalAlpha = rr(...a); g.lineWidth = rr(2, 9) * (w / 1024);
    g.beginPath(); g.moveTo(x, from); g.quadraticCurveTo(x + rr(-4, 4), from + L / 2, x + rr(-6, 6), from + L); g.stroke();
  }
  g.globalAlpha = 1;
}
export function grimeUp(g, w, h, a = .35, color = '90,62,40') {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `rgba(${color},0)`); gr.addColorStop(.6, `rgba(${color},${a * .2})`); gr.addColorStop(1, `rgba(${color},${a})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
export function chips(g, w, h, n, color = '#d8c7a5', area = [0, 0, 1, 1]) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    blob(g, rr(area[0], area[2]) * w, rr(area[1], area[3]) * h, rr(3, 11) * (w / 1024), rr(2, 5) * (w / 1024), .5, 7);
    g.fill();
  }
}
export function crack(g, x, y, steps, ang, scale = 1, color = 'rgba(70,58,46,.75)', wdt = 2) {
  g.strokeStyle = color; g.lineWidth = wdt; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y);
  const pts = [[x, y]];
  for (let i = 0; i < steps; i++) {
    ang += rr(-.7, .7); const L = rr(10, 28) * scale;
    x += Math.cos(ang) * L; y += Math.sin(ang) * L; g.lineTo(x, y); pts.push([x, y]);
  }
  g.stroke();
  return pts;
}
export function weed(g, x, y, s = 1, color = '#6f7d4c') {
  g.strokeStyle = color; g.lineWidth = 2.2 * s; g.lineCap = 'round';
  for (let i = 0, n = 4 + (R() * 6 | 0); i < n; i++) {
    const a = rr(-2.6, -.5), L = rr(8, 24) * s;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * L * .4, y + Math.sin(a) * L * .7, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
  }
}
// soft alpha edge so a surface dissolves like a wash
export function washEdge(g, w, h, inset = .12, jag = .25, seed = 3) {
  const R2 = rng(seed);
  const [m, mg] = canvas(w, h);
  mg.filter = `blur(${Math.round(w * .02)}px)`;
  mg.fillStyle = '#000';
  mg.beginPath();
  const n = 40;
  for (let k = 0; k <= n; k++) {
    const a = k / n * Math.PI * 2, j = 1 - inset - R2() * jag * inset * 2;
    const px = w / 2 + Math.cos(a) * w / 2 * j, py = h / 2 + Math.sin(a) * h / 2 * j;
    k ? mg.lineTo(px, py) : mg.moveTo(px, py);
  }
  mg.closePath(); mg.fill();
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(m, 0, 0);
  g.globalCompositeOperation = 'source-over';
}

export function text(g, str, x, y, { font, size, color, align = 'center', base = 'alphabetic', stroke, sw = 0, spacing = 0, alpha = 1 }) {
  g.font = `${font.replace('$', size + 'px')}`;
  g.textAlign = align; g.textBaseline = base; g.globalAlpha = alpha;
  if (spacing) g.letterSpacing = spacing + 'px';
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke; g.lineWidth = sw; g.strokeText(str, x, y); }
  g.fillStyle = color; g.fillText(str, x, y);
  g.globalAlpha = 1; g.letterSpacing = '0px';
}

export function reseed(s) { R = rng(s); }
export { rr };
