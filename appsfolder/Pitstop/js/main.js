import * as THREE from 'three';
import { ALBUM } from './album.js';
import { LOOKS, makeState, copyState, blendState } from './looks.js';
import { buildStation } from './station.js';
import { buildEnv } from './env.js';
import { Painter } from './paint.js';
import { createPlayer } from './player.js';
import { createPlayAlong } from './playalong.js';

const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// ------------------------------------------------------------------ page text
document.title = ALBUM.pageTitle || `${ALBUM.title} · ${ALBUM.artist}`;
$('albumTitle').textContent = ALBUM.title;
$('artist').textContent = ALBUM.artist;
$('note').textContent = ALBUM.placeholderNote || '';
$('links').innerHTML = '';
ALBUM.links.forEach(l => { const a = document.createElement('a'); a.href = l.url; a.textContent = l.label; a.rel = 'noopener'; a.target = '_blank'; $('links').append(a); });

// ------------------------------------------------------------------ scene
let onTap = null;
async function start() {
  await Promise.all(["40px Shrikhand", "700 40px 'Josefin Sans'", "700 40px 'Courier Prime'", "40px Righteous"].map(f => document.fonts.load(f).catch(() => { })));
  const canvasEl = $('gl');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { $('noGL').hidden = false; document.body.classList.add('ready'); return null; }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const env = buildEnv(scene);
  const { root, anim } = buildStation();
  scene.add(root);
  root.traverse(o => { if (o.isMesh && o.material && !o.material.isMeshBasicMaterial) o.receiveShadow = true; });

  // drifting dust, lit by the music
  const N = 420, dpos = new Float32Array(N * 3), dsp = new Float32Array(N);
  for (let i = 0; i < N; i++) { dpos[i * 3] = -24 + Math.random() * 44; dpos[i * 3 + 1] = Math.random() * 5; dpos[i * 3 + 2] = -6 + Math.random() * 24; dsp[i] = .4 + Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#fff6e0', size: .07, transparent: true, opacity: .35, depthWrite: false }));
  scene.add(dust);

  const cam = new THREE.PerspectiveCamera(31, 1, .5, 3000);
  const painter = new Painter(renderer, '#efe5cf');

  // 3/4 view from the front-left, a little above eye level
  const base = { yaw: -.6, pitch: .035, dist: 31, target: new THREE.Vector3(-2.2, 3.1, 0) };
  const view = { yaw: 0, pitch: 0, ty: 0, tp: 0, dist: 1, shift: 0 };
  function resize() {
    const w = innerWidth, h = innerHeight, a = w / h;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    painter.setSize(w, h, dpr);
    cam.aspect = a;
    view.dist = Math.min(1.55, Math.max(1, 1.3 / a));
    base.target.x = a < 1.1 ? -1.2 : -2.2;
    const head = document.querySelector('header').getBoundingClientRect().bottom;
    const ph = document.querySelector('.player').getBoundingClientRect().height;
    document.documentElement.style.setProperty('--ph', ph + 'px');
    const want = a < 1.1 ? (head + (h - ph - 30)) / 2 : h * .5;
    view.shift = want - h * .5;
    cam.setViewOffset(w, h, 0, -view.shift, w, h);
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  let drag = null, px = 0, py = 0;
  canvasEl.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: view.ty, pitch: view.tp, t: performance.now(), moved: 0 }; canvasEl.setPointerCapture(e.pointerId); });
  canvasEl.addEventListener('pointermove', e => {
    px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5;
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    view.ty = Math.max(-.42, Math.min(.42, drag.yaw - (e.clientX - drag.x) / innerWidth * 1.4));
    view.tp = Math.max(-.08, Math.min(.22, drag.pitch + (e.clientY - drag.y) / innerHeight * .6));
  });
  canvasEl.addEventListener('pointerup', e => {
    if (drag && drag.moved < 8 && performance.now() - drag.t < 450) {
      view.ty = drag.yaw; view.tp = drag.pitch;          // a tap, not a look-around
      onTap && onTap(e.clientX / innerWidth, e.clientY / innerHeight);
    }
    drag = null;
  });
  canvasEl.addEventListener('pointercancel', () => drag = null);
  return { renderer, scene, cam, painter, anim, env, dust, dpos, dsp, base, view, resize, get px() { return px }, get py() { return py } };
}

// ------------------------------------------------------------------ time of day
const look = makeState(LOOKS[0]), lookFrom = makeState(LOOKS[0]), lookTo = makeState(LOOKS[0]);
let lookT = 1, lookDur = 3.5;
function setLook(i, instant = false) {
  copyState(lookFrom, look);
  copyState(lookTo, makeState(LOOKS[i % LOOKS.length]));
  lookT = instant || reduce.matches ? 1 : 0;
  if (lookT === 1) copyState(look, lookTo);
}

// ------------------------------------------------------------------ player
const ripples = [];
let pulse = 0, along = null;
const player = createPlayer(ALBUM, {
  times: LOOKS.map(l => l.time),
  onTrack: (i, why) => { if (!along) return; if (why === 'play') along.announce(); else { setLook(i); along.resetForTrack(); } }
});
along = createPlayAlong(player, {
  onNote: n => { ripples.push({ nx: n.nx, ny: n.ny, deg: n.deg, born: performance.now() }); pulse = 1; },
  onKey: (name, src) => { $('hint').textContent = `Tap the scene to play along · ${src === 'listening' ? 'hearing' : 'in'} ${name}`; }
});
onTap = (nx, ny) => along.play(nx, ny);
along.resetForTrack();

// ------------------------------------------------------------------ loop
const S = await start();
setLook(0, true);
if (S) {
  S.resize();
  document.body.classList.add('ready');
  const { scene, cam, painter, anim, env, dust, dpos, dsp, base, view } = S;
  const Lt = anim.lights;
  const tubeOff = new THREE.Color('#9d998e'), tubeOn = new THREE.Color(1.4, 1.38, 1.28);
  const lampOn = new THREE.Color(1.6, 1.25, .8);
  let flick = 1, last = performance.now(), uiMode = '';
  const tgt = new THREE.Vector3();

  // tap feedback: a ring spreading across the ground and a brief warm light
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.06), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  const ringTex = (() => {               // a soft, brushy ring of light
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 60, 128, 128, 126);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.55, 'rgba(255,255,255,.35)'); gr.addColorStop(.8, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const inner = g.createRadialGradient(128, 128, 0, 128, 128, 70);
    inner.addColorStop(0, 'rgba(255,255,255,.35)'); inner.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = inner; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const ringTexDay = (() => {            // daylight version: a bright crest with a soft shadow inside it
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const sh = g.createRadialGradient(128, 128, 70, 128, 128, 104);
    sh.addColorStop(0, 'rgba(60,44,36,0)'); sh.addColorStop(.75, 'rgba(60,44,36,.45)'); sh.addColorStop(1, 'rgba(60,44,36,0)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 256);
    const cr = g.createRadialGradient(128, 128, 98, 128, 128, 124);
    cr.addColorStop(0, 'rgba(255,252,240,0)'); cr.addColorStop(.45, 'rgba(255,252,240,1)'); cr.addColorStop(1, 'rgba(255,252,240,0)');
    g.fillStyle = cr; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const tapLight = new THREE.PointLight('#ffd49a', 0, 9, 1.4); scene.add(tapLight);
  const live = [];
  function spawnRipple(r) {
    ndc.set(r.nx * 2 - 1, -(r.ny * 2 - 1));
    ray.setFromCamera(ndc, cam);
    const night = look.ui === 'light';
    const m = new THREE.MeshBasicMaterial({ map: night ? ringTex : ringTexDay, transparent: true, opacity: 1, blending: night ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    if (night) m.color.setRGB(2.4, 1.7, .9);
    const mesh = new THREE.Mesh(ringGeo, m); mesh.renderOrder = 3;
    const onGround = ray.ray.intersectPlane(ground, hit) && hit.distanceTo(cam.position) < 120;
    if (onGround) { mesh.position.copy(hit); mesh.rotation.x = -Math.PI / 2; }
    else { mesh.position.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 40); mesh.lookAt(cam.position); }
    scene.add(mesh);
    tapLight.position.copy(mesh.position).add(new THREE.Vector3(0, 1.2, 0));
    live.push({ mesh, born: r.born, big: onGround ? 2.4 + r.deg * .15 : 3 });
  }
  function updateRipples(now) {
    while (ripples.length) spawnRipple(ripples.shift());
    for (let i = live.length - 1; i >= 0; i--) {
      const r = live[i], k = Math.max(0, (now - r.born) / 2400);
      if (k >= 1) { scene.remove(r.mesh); r.mesh.material.dispose(); live.splice(i, 1); continue; }
      const e = 1 - Math.pow(1 - k, 3);
      r.mesh.scale.setScalar(.5 + e * r.big);
      r.mesh.material.opacity = Math.pow(1 - k, 1.2);
    }
    tapLight.intensity = pulse * (look.ui === 'light' ? 14 : 4);
    pulse *= .92;
  }

  function frame(now) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; const t = now / 1000;
    const still = reduce.matches;
    const { bass, mid, tre, kick, playing } = player.levels();
    along.listen();
    updateRipples(now);

    // blend toward the current track's time of day
    if (lookT < 1) {
      lookT = Math.min(1, lookT + dt / lookDur);
      const k = lookT * lookT * (3 - 2 * lookT);
      blendState(look, lookFrom, lookTo, k);
    }
    const L = look;
    env.apply(L);
    painter.mat.uniforms.paper.value.copy(L.paper);
    if (L.ui !== uiMode) { uiMode = L.ui; document.body.dataset.ui = uiMode; }

    // shop interior + window spill
    const hum = 1 + Math.sin(t * 7.3) * .015;
    anim.glass.forEach(m => m.emissiveIntensity = L.interior * .8 * hum);
    Lt.win.forEach((p, i) => p.intensity = L.spill * (i === 2 ? 26 : 34) * hum);
    anim.spill.forEach(m => m.opacity = L.spill * .8 * hum);

    // canopy tubes: base level for the hour, pulsing with the bass; one never quite worked
    anim.tubes.forEach((m, i) => {
      let k = Math.min(1, L.tubes + (playing ? bass * .45 * Math.max(.3, L.tubes) : 0) + pulse * .25);
      if (i === 4 && Math.random() < (playing ? .06 + tre * .25 : .02)) k *= .1;
      m.color.copy(tubeOff).lerp(tubeOn, k);
    });
    Lt.can.forEach(p => p.intensity = L.tubes * 22 * (1 + (playing ? bass * .4 : 0)));
    anim.lampGlow.forEach(m => m.color.setRGB(0, 0, 0).lerp(lampOn, L.lamps));
    Lt.lamps.forEach(p => p.intensity = L.lamps * 7);

    // neon: lit when the hour calls for it, breathing with the mids; a tired transformer drops out on transients
    if (playing && Math.random() < tre * .08) flick = .15; flick += (1 - flick) * .12;
    const neonLvl = pulse * .5 + (L.neon * (.85 + (playing ? mid * .5 : .15 * Math.sin(t * 2.1))) + (playing ? mid * 1.2 * (1 - L.neon) : 0)) * flick;
    anim.neon.forEach((m, i) => m.emissiveIntensity = neonLvl * 1.7 * (i === 5 ? .6 : 1));
    Lt.neon.intensity = neonLvl * 20;
    anim.signs.forEach(m => m.emissiveIntensity = L.neon * .55);
    Lt.pole.intensity = L.neon * 10;

    if (!still) {
      anim.dangle.rotation.z = Math.sin(t * 1.1) * .03 + (playing ? kick * .5 : 0);
      anim.dangle.rotation.x = Math.sin(t * .7) * .02;
      anim.hang.rotation.x = Math.sin(t * 1.3) * .05 + (playing ? mid * .12 * Math.sin(t * 4.2) : 0);
      anim.closed.rotation.z = Math.sin(t * 1.7) * .04 + (playing ? mid * .1 : 0);
      const gust = playing ? 1 + kick * 10 + tre * 2 : 1;
      for (let i = 0; i < dsp.length; i++) {
        dpos[i * 3] += dsp[i] * gust * dt * .9;
        dpos[i * 3 + 1] += Math.sin(t * .8 + i) * dt * .08;
        if (dpos[i * 3] > 22) { dpos[i * 3] = -24; dpos[i * 3 + 1] = Math.random() * 5; }
      }
      dust.geometry.attributes.position.needsUpdate = true;
    }
    const lightK = Math.min(1, .2 + L.sunI * .3 + L.interior * .3);
    dust.material.opacity = (.22 + (playing ? tre * .8 : 0)) * lightK;
    dust.material.size = .06 + (playing ? bass * .06 : 0);

    // camera
    const ease = still ? 1 : Math.min(1, Math.max(0, 1 - Math.pow(.02, dt)));
    view.yaw += (view.ty + (still ? 0 : S.px * .05 + Math.sin(t * .05) * .02) - view.yaw) * ease;
    view.pitch += (view.tp + (still ? 0 : -S.py * .03) - view.pitch) * ease;
    const yaw = base.yaw + view.yaw, pitch = base.pitch + view.pitch;
    const dist = base.dist * view.dist * (1 - (playing && !still ? bass * .012 : 0));
    tgt.copy(base.target);
    cam.position.set(tgt.x + Math.sin(yaw) * Math.cos(pitch) * dist, tgt.y + Math.sin(pitch) * dist, tgt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    cam.lookAt(tgt);

    painter.render(scene, cam, t);
    player.tick();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__scene = { ...S, setLook, look, along };
} else {
  // no 3D: still keep the player running
  (function tick() { player.tick(); requestAnimationFrame(tick); })();
}
