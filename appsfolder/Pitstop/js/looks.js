// Seven times of day, one per track. Every value here can be blended, so the
// scene moves smoothly from one look to the next when the track changes.
//
// sunDir   direction the light comes FROM (sun or moon), any length
// sunI     strength of that light; hemiI strength of the sky/ground fill
// interior lights inside the shop (glass glow); spill = light thrown on the asphalt
// neon     the MERIDIAN letters and pole sign; tubes = canopy lights; lamps = gooseneck lamps
// stars, moon, cloudAmt, sunGlow shape the sky; paper is the colour the edges dissolve into
// ui       'dark' text for light scenes, 'light' text for night scenes
import * as THREE from 'three';

export const LOOKS = [
  { // 1 · 4am — early dawn, almost no light, sign lit
    time: '4:00 am',
    sunDir: [40, 3, -60], sun: '#7d86b0', sunI: .3,
    sky: '#38425f', ground: '#24222c', hemiI: .45,
    skyTop: '#0f1528', skyMid: '#25304c', skyLow: '#5b5266', glow: '#a07a78', sunGlow: .55, sunDisc: 0,
    cloud: '#2f3650', cloudAmt: .45, stars: .6, moon: 0,
    fog: '#2e3445', fogNear: 30, fogFar: 520, paper: '#262b39',
    interior: .18, spill: .08, neon: 1, tubes: .12, lamps: 0, ui: 'light'
  },
  { // 2 · 8am — gentle morning, lightly cloudy, lights on inside
    time: '8:00 am',
    sunDir: [-46, 15, 14], sun: '#ffdcb0', sunI: 1.9,
    sky: '#b7c4d6', ground: '#c4ad8c', hemiI: 1.15,
    skyTop: '#7d9fbb', skyMid: '#b8cad3', skyLow: '#ece0c9', glow: '#ffe3b8', sunGlow: .5, sunDisc: .6,
    cloud: '#f4eee2', cloudAmt: .85, stars: 0, moon: 0,
    fog: '#dcdcd2', fogNear: 60, fogFar: 900, paper: '#ece5d4',
    interior: .6, spill: .1, neon: 0, tubes: .2, lamps: 0, ui: 'dark'
  },
  { // 3 · midday — bright sun overhead
    time: '12:00 pm',
    sunDir: [-6, 60, 8], sun: '#fff8ea', sunI: 3.1,
    sky: '#a6bedf', ground: '#d2b98f', hemiI: 1.45,
    skyTop: '#3f84c0', skyMid: '#86b6d6', skyLow: '#d6e2e0', glow: '#ffffff', sunGlow: .2, sunDisc: 0,
    cloud: '#fbf8f0', cloudAmt: .35, stars: 0, moon: 0,
    fog: '#d9dfdc', fogNear: 80, fogFar: 1200, paper: '#efe8d6',
    interior: .08, spill: 0, neon: 0, tubes: .08, lamps: 0, ui: 'dark'
  },
  { // 4 · 4pm — early afternoon light
    time: '4:00 pm',
    sunDir: [36, 24, 22], sun: '#ffe2b4', sunI: 2.5,
    sky: '#b4bfd4', ground: '#d4b285', hemiI: 1.2,
    skyTop: '#5b8cb8', skyMid: '#a9c3cf', skyLow: '#ecdcc0', glow: '#ffe2b0', sunGlow: .4, sunDisc: .5,
    cloud: '#f8eedc', cloudAmt: .5, stars: 0, moon: 0,
    fog: '#e2dbcb', fogNear: 70, fogFar: 1000, paper: '#efe4cf',
    interior: .15, spill: .02, neon: 0, tubes: .1, lamps: 0, ui: 'dark'
  },
  { // 5 · 7pm — sunset: reds, pinks, oranges; all the lights inside on
    time: '7:00 pm',
    sunDir: [50, 5, -62], sun: '#ff8a58', sunI: 1.6,
    sky: '#9a7fa6', ground: '#7a5048', hemiI: .85,
    skyTop: '#4d4e8a', skyMid: '#d9788a', skyLow: '#ffb070', glow: '#ff9a5a', sunGlow: 1, sunDisc: 1,
    cloud: '#ff9f86', cloudAmt: .75, stars: 0, moon: 0,
    fog: '#c98a86', fogNear: 50, fogFar: 800, paper: '#efd6c4',
    interior: 1, spill: .45, neon: .55, tubes: .8, lamps: .7, ui: 'dark'
  },
  { // 6 · 10pm — very late dusk, lights on, light streaming onto the asphalt
    time: '10:00 pm',
    sunDir: [45, 8, -60], sun: '#5a6aa8', sunI: .4,
    sky: '#2e3a66', ground: '#1e1c26', hemiI: .6,
    skyTop: '#0d1430', skyMid: '#26335e', skyLow: '#5d4f72', glow: '#7a6090', sunGlow: .45, sunDisc: 0,
    cloud: '#2a3256', cloudAmt: .4, stars: .5, moon: 0,
    fog: '#262c44', fogNear: 30, fogFar: 520, paper: '#20263a',
    interior: 1.35, spill: 1, neon: .85, tubes: 1, lamps: 1, ui: 'light'
  },
  { // 7 · midnight — blue moonlight, dim interior, sign lit
    time: '12:00 am',
    sunDir: [-24, 42, 26], sun: '#9fb6ec', sunI: .7,
    sky: '#2a3660', ground: '#14131c', hemiI: .45,
    skyTop: '#070b1a', skyMid: '#152040', skyLow: '#2c3656', glow: '#9fb6ec', sunGlow: .35, sunDisc: .9,
    cloud: '#26304e', cloudAmt: .35, stars: 1, moon: 1,
    fog: '#1b2133', fogNear: 30, fogFar: 520, paper: '#1a1f2e',
    interior: .3, spill: .18, neon: 1, tubes: .12, lamps: .15, ui: 'light'
  }
];

const COLORS = ['sun', 'sky', 'ground', 'skyTop', 'skyMid', 'skyLow', 'glow', 'cloud', 'fog', 'paper'];
const NUMS = ['sunI', 'hemiI', 'sunGlow', 'sunDisc', 'cloudAmt', 'stars', 'moon', 'fogNear', 'fogFar', 'interior', 'spill', 'neon', 'tubes', 'lamps'];

// a mutable working copy with THREE.Color / Vector3 values
export function makeState(L) {
  const s = { time: L.time, ui: L.ui, sunDir: new THREE.Vector3(...L.sunDir).normalize() };
  COLORS.forEach(k => s[k] = new THREE.Color(L[k]));
  NUMS.forEach(k => s[k] = L[k]);
  return s;
}
export function copyState(dst, src) {
  dst.time = src.time; dst.ui = src.ui; dst.sunDir.copy(src.sunDir);
  COLORS.forEach(k => dst[k].copy(src[k]));
  NUMS.forEach(k => dst[k] = src[k]);
  return dst;
}
export function blendState(out, a, b, k) {
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, k).normalize();
  COLORS.forEach(c => out[c].copy(a[c]).lerp(b[c], k));
  NUMS.forEach(n => out[n] = a[n] + (b[n] - a[n]) * k);
  out.ui = k < .5 ? a.ui : b.ui; out.time = b.time;
  return out;
}
