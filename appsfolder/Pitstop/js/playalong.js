// Play along: tap the scene (or press A–K) to play notes in the key of the
// song that's on. The key comes from the track's `key` in album.js if given,
// otherwise it's worked out by listening to the music as it plays.
// Notes follow the song's loudness and brightness and share an echo and room.

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const PARSE = { C: 0, 'C#': 1, DB: 1, D: 2, 'D#': 3, EB: 3, E: 4, F: 5, 'F#': 6, GB: 6, G: 7, 'G#': 8, AB: 8, A: 9, 'A#': 10, BB: 10, B: 11 };
// Krumhansl–Kessler key profiles
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const PENTA = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };
const KEYS_ROW = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];

export function parseKey(s) {
  if (!s) return null;
  const m = /^\s*([A-Ga-g])([#b♯♭]?)\s*(major|minor|maj|min|m)?\s*$/i.exec(s);
  if (!m) return null;
  const acc = m[2].replace('♯', '#').replace('♭', 'b');
  const root = PARSE[(m[1] + acc).toUpperCase()];
  const q = (m[3] || 'major').toLowerCase();
  return { root, mode: q.startsWith('min') || q === 'm' ? 'minor' : 'major' };
}
const keyName = k => `${NAMES[k.root]} ${k.mode}`;

function corr(a, b) {
  const n = a.length; let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; num += x * y; da += x * x; db += y * y; }
  return num / Math.sqrt(da * db || 1);
}

export function createPlayAlong(player, { onNote, onKey }) {
  let ctx, bus, chroma, freq, time, verb, echo, echoFb;
  const acc = new Float32Array(12);
  let heard = 0, detected = null, detectedScore = -1, lastT = 0, sinceCheck = 0, level = 0, bright = .5;

  function ensure() {
    const g = player.graph();               // creates the AudioContext on first use (inside a click)
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = g.ctx;
    // listen to the music (not to our own notes) for key, loudness and brightness
    chroma = ctx.createAnalyser(); chroma.fftSize = 8192; chroma.smoothingTimeConstant = .6;
    g.master.connect(chroma);
    freq = new Float32Array(chroma.frequencyBinCount); time = new Float32Array(chroma.fftSize);
    // our notes: dry + room + echo, into the analyser so the scene reacts to them too
    bus = ctx.createGain(); bus.gain.value = .9;
    const out = ctx.createGain(); out.connect(g.analyser);
    bus.connect(out);
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = .32; bus.connect(verb).connect(wet).connect(out);
    echo = ctx.createDelay(1.5); echo.delayTime.value = .42;
    echoFb = ctx.createGain(); echoFb.gain.value = .32;
    const echoLP = ctx.createBiquadFilter(); echoLP.type = 'lowpass'; echoLP.frequency.value = 2600;
    const echoOut = ctx.createGain(); echoOut.gain.value = .3;
    bus.connect(echo); echo.connect(echoLP).connect(echoFb).connect(echo); echoLP.connect(echoOut).connect(out);
  }

  // --- listening: called every frame
  function listen() {
    if (!chroma) return;
    const now = performance.now() / 1000, dt = Math.min(.25, lastT ? now - lastT : 0); lastT = now;
    const playingFile = player.playingFile();
    chroma.getFloatTimeDomainData(time);
    let rms = 0; for (let i = 0; i < time.length; i += 4) rms += time[i] * time[i];
    rms = Math.sqrt(rms / (time.length / 4));
    level += (rms - level) * .05;
    if (!playingFile) return;
    chroma.getFloatFrequencyData(freq);
    const sr = ctx.sampleRate, N = chroma.fftSize;
    let cs = 0, ct = 0;
    for (let k = Math.ceil(55 * N / sr); k < 2100 * N / sr; k++) {
      const db = freq[k]; if (db < -90) continue;
      const mag = Math.pow(10, db / 20), f = k * sr / N;
      const pc = ((Math.round(12 * Math.log2(f / 440)) + 69) % 12 + 12) % 12;
      acc[pc] += mag; cs += mag * f; ct += mag;
    }
    if (ct > 0) bright += (Math.min(1, cs / ct / 1500) - bright) * .03;
    const keep = Math.exp(-dt / 12);              // remember roughly the last 12 seconds
    for (let i = 0; i < 12; i++) acc[i] *= keep;
    heard += dt; sinceCheck += dt;
    if (sinceCheck > .5 && heard > 2.5) {
      sinceCheck = 0;
      let best = null, bs = -2;
      for (let r = 0; r < 12; r++) for (const mode of ['major', 'minor']) {
        const prof = mode === 'major' ? MAJ : MIN;
        const rot = prof.map((_, i) => prof[(i - r + 12) % 12]);
        const s = corr(acc, rot);
        if (s > bs) { bs = s; best = { root: r, mode }; }
      }
      // only change key when the evidence clearly moves on
      if (!detected || (best.root !== detected.root || best.mode !== detected.mode) && bs > detectedScore + .04) {
        detected = best; detectedScore = bs; onKey(keyName(detected), 'listening');
      } else if (best.root === detected.root && best.mode === detected.mode) detectedScore = bs;
    }
  }
  function resetForTrack() {
    acc.fill(0); heard = 0; sinceCheck = 0; detected = null; detectedScore = -1;
    onKey(keyName(currentKey()), source());
  }
  function source() { return player.trackKey() ? 'set' : player.playingFile() ? 'listening' : 'loop'; }
  function currentKey() {
    return parseKey(player.trackKey()) || (player.playingFile() ? detected : null) || player.loopKey() || { root: 9, mode: 'minor' };
  }

  // --- the note: a soft electric-piano tone with a faint bell on top
  function voice(f, t, v, out) {
    const g = ctx.createGain(); g.connect(out);
    const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain();
    c.frequency.value = f; m.frequency.value = f;
    mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * .04, t + 1.1);
    m.connect(mg).connect(c.frequency); c.connect(g);
    const b = ctx.createOscillator(), bg = ctx.createGain(); b.frequency.value = f * 3.01;
    bg.gain.setValueAtTime(.12, t); bg.gain.exponentialRampToValueAtTime(.0001, t + .9);
    b.connect(bg).connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .8, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
    [c, m, b].forEach(o => { o.start(t); o.stop(t + 2.5); });
  }

  // nx, ny in 0–1 across the screen: left→right climbs the scale, the top half is an octave up
  function play(nx, ny) {
    ensure();
    player.poke();
    const k = currentKey(), scale = PENTA[k.mode];
    const steps = 8, i = Math.max(0, Math.min(steps - 1, Math.floor(nx * steps)));
    const oct = ny < .45 ? 1 : 0;
    const deg = i + oct * 5;
    const midi = 57 + k.root + scale[deg % 5] + 12 * Math.floor(deg / 5) - (k.root > 6 ? 12 : 0);
    const f = 440 * 2 ** ((midi - 69) / 12);
    const t = ctx.currentTime + .005;
    // sit inside the mix: louder songs → firmer notes; darker songs → darker notes
    const v = player.playingAny() ? Math.max(.22, Math.min(.75, .2 + level * 3)) : .5;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass';
    tone.frequency.value = player.playingFile() ? 1200 + bright * 7000 : 6000;
    tone.connect(bus);
    voice(f, t, v, tone);
    onNote({ nx, ny, deg, midi });
  }

  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const i = KEYS_ROW.indexOf(e.key.toLowerCase());
    if (i < 0) return;
    play((i + .5) / KEYS_ROW.length, e.shiftKey ? .2 : .7);
  });

  const announce = () => { ensure(); onKey(keyName(currentKey()), source()); };   // called when playback starts
  return { play, listen, resetForTrack, announce };
}
