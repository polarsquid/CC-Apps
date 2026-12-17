// The album player: plays each track's file from /audio, falls back to a
// placeholder loop when a file isn't there, and measures the music so the
// scene can react to it.
const $ = id => document.getElementById(id);
const fmt = s => { s = Math.max(0, s | 0); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEYS = [45, 43, 41, 40, 38, 47, 36];   // placeholder loop roots, one per track
const DEMO_DEFAULT = 96;

export function createPlayer(album, { onTrack, times }) {
  const secs = s => { const m = /^(\d+):(\d\d)$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 0; };
  const tracks = album.tracks.map((t, i) => ({ ...t, root: KEYS[i % KEYS.length], missing: !t.file, dur: 0, len: secs(t.length) }));
  const audio = new Audio(); audio.preload = 'metadata';
  let vol = 1; try { const s = localStorage.getItem('pitstop-volume'); if (s !== null) vol = Math.max(0, Math.min(1, +s)); } catch (e) { }
  let out = null;
  let cur = 0, ctx, analyser, data, master, playing = false, demo = null, demoStart = 0, pausedAt = 0;
  let bass = 0, mid = 0, tre = 0, peak = 0, kick = 0, poked = -1e9;

  // find out which audio files exist (quietly; missing ones use the placeholder)
  tracks.forEach(t => {
    if (!t.file) return;
    fetch(t.file, { method: 'HEAD' }).then(r => { const n = +r.headers.get('content-length'); t.missing = !r.ok; t.broken = r.ok && n > 0 && n < 2000; if (t.broken) t.missing = true; if (t === tracks[cur]) status(); }).catch(() => { t.missing = true; if (t === tracks[cur]) status(); });
  });

  const demoLen = () => tracks[cur].len || DEMO_DEFAULT;
  const src = t => t.url || (!t.missing && t.file) || '';
  const hasFile = () => !!src(tracks[cur]);
  const duration = () => hasFile() ? (audio.duration || tracks[cur].dur || 0) : demoLen();
  const position = () => hasFile() ? audio.currentTime : (demo ? ctx.currentTime - demoStart : pausedAt);

  function status() {
    const t = tracks[cur];
    $('status').textContent = src(t) ? '' : t.broken ? `This track's audio file is empty or damaged (${t.file}), so a placeholder loop plays.` : 'No audio file for this track yet, so a placeholder loop plays.';
  }
  function renderList() {
    $('list').innerHTML = tracks.map((t, i) => `<li><button data-i="${i}" aria-current="${i === cur}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${esc(t.title)}<small>${esc(times[i] || '')}</small></span><span class="d">${t.dur ? fmt(t.dur) : t.len ? fmt(t.len) : ''}</span></button></li>`).join('');
  }
  function renderNow() {
    $('trackNo').textContent = `Track ${cur + 1} of ${tracks.length} · ${times[cur] || ''}`;
    $('trackName').textContent = tracks[cur].title;
    renderList(); status();
  }
  function setPlayIcon() {
    $('playIcon').innerHTML = playing ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4v16l13-8z"/>';
    $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  function initAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new AudioContext();
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = .78;
    data = new Uint8Array(analyser.frequencyBinCount);
    master = ctx.createGain(); master.gain.value = .9;
    // volume sits after the analyser, so the scene reacts the same at any volume
    out = ctx.createGain(); out.gain.value = vol * vol;
    master.connect(analyser); analyser.connect(out).connect(ctx.destination);
    ctx.createMediaElementSource(audio).connect(master);
  }

  // placeholder music: a slow, dusty loop so the scene has something to react to
  function startDemo(offset = 0) {
    stopDemo();
    const k = tracks[cur].root, beat = 60 / (78 + cur * 3), t0 = ctx.currentTime + .05;
    demoStart = t0 - offset;
    const bus = ctx.createGain(); bus.gain.value = .55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    bus.connect(lp).connect(master);
    const hz = m => 440 * 2 ** ((m - 69) / 12);
    const chords = [[0, 7, 12, 16], [5, 12, 17, 21], [-3, 4, 9, 12], [-5, 2, 7, 11]];
    const nodes = [];
    for (let b = Math.ceil(offset / beat); b < demoLen() / beat; b++) {
      const t = demoStart + b * beat;
      if (b % 2 === 0 || b % 8 === 7) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .18);
        g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .32);
        o.connect(g).connect(bus); o.start(t); o.stop(t + .35); nodes.push(o);
      }
      {
        const len = .06, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
        n.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 6000; g.gain.value = b % 2 ? .22 : .1;
        n.connect(hp).connect(g).connect(bus); n.start(t + beat / 2); nodes.push(n);
      }
      if (b % 4 === 0) chords[(b / 4 | 0) % 4].forEach((iv, j) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = j ? 'triangle' : 'sawtooth'; o.frequency.value = hz(k + iv + (j ? 0 : -12)); o.detune.value = (j - 1.5) * 6;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(j ? .05 : .035, t + .6); g.gain.linearRampToValueAtTime(0, t + beat * 4.1);
        o.connect(g).connect(bus); o.start(t); o.stop(t + beat * 4.2); nodes.push(o);
      });
      if (b % 2 === 1) {
        const scale = [0, 3, 5, 7, 10, 12, 15], o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square'; o.frequency.value = hz(k + 12 + scale[(b * 5 + cur) % 7]);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.025, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + beat * .9);
        o.connect(g).connect(bus); o.start(t); o.stop(t + beat); nodes.push(o);
      }
    }
    demo = { bus, nodes };
  }
  function stopDemo() {
    if (!demo) return;
    demo.nodes.forEach(n => { try { n.stop(); } catch (e) { } });
    demo.bus.disconnect(); demo = null;
  }

  async function play() {
    initAudio();
    const t = tracks[cur];
    if (hasFile()) {
      const s = src(t);
      if (!audio.src.endsWith(s.replace(/^\.\//, ''))) audio.src = s;
      try { await audio.play(); }
      catch (e) { if (e.name === 'NotAllowedError') return; t.missing = true; t.broken = true; status(); startDemo(0); }
    } else startDemo(pausedAt);
    playing = true; setPlayIcon(); onTrack(cur, 'play');
  }
  function pause() {
    if (hasFile()) audio.pause(); else { pausedAt = position(); stopDemo(); }
    playing = false; setPlayIcon();
  }
  function go(i, autoplay = playing) {
    if (playing) pause();
    cur = (i + tracks.length) % tracks.length; pausedAt = 0;
    if (hasFile()) audio.src = src(tracks[cur]); else audio.removeAttribute('src');
    renderNow(); onTrack(cur);
    if (autoplay) play();
  }
  function seek(s) {
    if (hasFile()) { if (isFinite(audio.duration)) audio.currentTime = s; }
    else { pausedAt = s; if (playing) startDemo(s); }
  }
  audio.addEventListener('ended', () => go(cur + 1, true));
  audio.addEventListener('loadedmetadata', () => { tracks[cur].dur = audio.duration; renderList(); });
  audio.addEventListener('error', () => {
    const t = tracks[cur];
    if (!audio.getAttribute('src') || t.url) return;
    t.missing = true; status();
    if (playing) startDemo(0);
  });

  $('play').onclick = () => playing ? pause() : play();
  $('prev').onclick = () => position() > 3 ? seek(0) : go(cur - 1);
  $('next').onclick = () => go(cur + 1);
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i, true); };
  $('listBtn').onclick = () => { const t = $('tracks'); t.hidden = !t.hidden; $('listBtn').setAttribute('aria-expanded', !t.hidden); };
  $('clearBtn').onclick = () => document.body.classList.add('clear');
  $('showBtn').onclick = () => document.body.classList.remove('clear');
  $('pos').oninput = e => seek(e.target.value / 1000 * duration());
  const volEl = $('vol');
  function setVol(v) {
    vol = v; volEl.value = Math.round(v * 100); volEl.style.setProperty('--p', Math.round(v * 100) + '%');
    volEl.setAttribute('aria-valuetext', Math.round(v * 100) + '%');
    $('volIcon').dataset.level = v === 0 ? 'mute' : v < .5 ? 'low' : 'high';
    if (out) out.gain.setTargetAtTime(v * v, ctx.currentTime, .03);
    try { localStorage.setItem('pitstop-volume', String(v)); } catch (e) { }
  }
  let lastVol = vol || 1;
  volEl.oninput = e => setVol(e.target.value / 100);
  $('muteBtn').onclick = () => { if (vol > 0) { lastVol = vol; setVol(0); } else setVol(lastVol || .8); $('muteBtn').setAttribute('aria-pressed', vol === 0); };
  setVol(vol);

  // preview your own songs before uploading them: drop files on the page
  // (matched to tracks 1–7 in file-name order; nothing leaves the browser)
  function loadFiles(list) {
    const files = [...list].filter(f => f.type.startsWith('audio') || /\.(mp3|wav|ogg|flac|m4a|aac)$/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!files.length) return;
    const was = playing; if (playing) pause();
    files.slice(0, tracks.length).forEach((f, i) => {
      const t = tracks[i]; if (t.url) URL.revokeObjectURL(t.url);
      t.url = URL.createObjectURL(f); t.dur = 0;
    });
    go(0, was);
    $('status').textContent = `Previewing ${Math.min(files.length, tracks.length)} dropped file(s) in this tab only.`;
  }
  let dragN = 0;
  addEventListener('dragenter', e => { e.preventDefault(); dragN++; document.body.classList.add('dragging'); });
  addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; document.body.classList.remove('dragging'); } });
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); dragN = 0; document.body.classList.remove('dragging'); loadFiles(e.dataTransfer.files); });
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
    if (e.code === 'Space' && !e.target.closest('button,a')) { e.preventDefault(); playing ? pause() : play(); }
    else if (e.key === 'ArrowRight') go(cur + 1);
    else if (e.key === 'ArrowLeft') go(cur - 1);
    else if (e.key === 'v' || e.key === 'V') document.body.classList.toggle('clear');
    else if (e.key === 'Escape') { $('tracks').hidden = true; $('listBtn').setAttribute('aria-expanded', 'false'); document.body.classList.remove('clear'); }
  });

  const band = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += data[i]; return s / (b - a) / 255; };
  function levels() {
    let B = 0, M = 0, T = 0;
    const active = playing || performance.now() - poked < 2500;   // tapped notes wake the scene too
    if (analyser && active) { analyser.getByteFrequencyData(data); B = band(1, 6); M = band(8, 48); T = band(60, 160); }
    bass += (B - bass) * .35; mid += (M - mid) * .2; tre += (T - tre) * .3;
    kick = Math.max(0, B - peak * .92); peak = Math.max(B, peak * .97);
    return { bass, mid, tre, kick, playing: active };
  }
  function tick() {
    const d = duration(), p = Math.min(d, position());
    if (!hasFile() && playing && p >= demoLen() - .05) go(cur + 1, true);
    $('cur').textContent = fmt(p); $('dur').textContent = fmt(d);
    const pos = $('pos'); if (document.activeElement !== pos) pos.value = d ? p / d * 1000 : 0;
    pos.style.setProperty('--p', (pos.value / 10) + '%');
  }

  renderNow(); setPlayIcon();
  return {
    levels, tick, go, get cur() { return cur; },
    graph() { initAudio(); return { ctx, master, analyser }; },
    poke() { poked = performance.now(); },
    playingFile: () => playing && hasFile(),
    playingAny: () => playing,
    trackKey: () => tracks[cur].key || '',
    loopKey: () => hasFile() ? null : { root: tracks[cur].root % 12, mode: 'minor' },
    fileUrl: () => src(tracks[cur]),
    position,
  };
}
