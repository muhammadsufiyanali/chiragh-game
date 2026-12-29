'use strict';
// =====================================================================
//  Awaaz: sound effects + raag par mabni khud-ba-khud banne wala music
// =====================================================================
const SND = (() => {
  let ac = null, master, sfxG, musG, delayIn, noiseBuf;
  let musicOn = true, sfxOn = true;
  try {
    const s = JSON.parse(localStorage.getItem('chiraghAudio') || '{}');
    if (s.m === false) musicOn = false;
    if (s.s === false) sfxOn = false;
  } catch (e) {}
  const persist = () => { try { localStorage.setItem('chiraghAudio', JSON.stringify({ m: musicOn, s: sfxOn })); } catch (e) {} };

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = .9; master.connect(comp);
    sfxG = ac.createGain(); sfxG.gain.value = sfxOn ? 1 : 0; sfxG.connect(master);
    musG = ac.createGain(); musG.gain.value = musicOn ? .5 : 0; musG.connect(master);
    // goonj (echo) — rubab jaisi awaaz ke liye
    delayIn = ac.createGain();
    const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
    dl.delayTime.value = .36; fb.gain.value = .35; lp.type = 'lowpass'; lp.frequency.value = 2000;
    delayIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(musG);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 50);
  }

  // ---------------------------------------------------------- sfx
  const TONES = {
    swing: [380, 140, 'triangle', .07, .11], heavy: [260, 70, 'sawtooth', .07, .2],
    blast: [800, 220, 'sawtooth', .045, .25], hit: [220, 70, 'square', .045, .09],
    hurt: [150, 45, 'sawtooth', .11, .35], pick: [700, 1500, 'sine', .08, .2],
    coin: [1300, 1900, 'square', .02, .07], lamp: [400, 1000, 'triangle', .09, .6],
    gate: [80, 220, 'square', .06, .9], boss: [70, 35, 'sawtooth', .14, 1.3],
    dash: [220, 560, 'sine', .05, .12], talk: [480, 500, 'square', .008, .03],
    shoot: [320, 520, 'sine', .022, .1], die: [300, 30, 'sawtooth', .11, 1.2],
    armor: [900, 650, 'square', .03, .08], beep: [1000, 1000, 'square', .025, .06],
    chest: [300, 620, 'triangle', .07, .3], page: [500, 900, 'sine', .05, .3],
    heart: [75, 42, 'sine', .45, .16], heart2: [62, 36, 'sine', .32, .14], scare: [1500, 160, 'sawtooth', .1, .75],
    orb: [190, 95, 'sine', .07, .3],
  };
  const NOISES = { explode: [900, .5, .35, 120], slam: [300, .4, .3, 90], heavy: [1500, .12, .08, 0], whisper: [2400, 1.3, .06, 0], bats: [5000, .7, .09, 0], rumble: [160, 1.8, .4, 45], scare: [3000, .5, .12, 0] };
  const ARPS = { ach: [659, 784, 988, 1319], free: [523, 659, 784, 1047], win: [392, 523, 659, 784, 1047] };
  const lastT = {};
  function tone(f0, f1, type, g, dur, t) {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(gn); gn.connect(sfxG); o.start(t); o.stop(t + dur + .02);
  }
  function noise(freq, dur, g, t, dest) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
    gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(gn); gn.connect(dest || sfxG); s.start(t); s.stop(t + dur + .02);
  }
  function sfx(n) {
    if (!ac || !sfxOn) return;
    const t = ac.currentTime;
    if (lastT[n] && t - lastT[n] < .035) return;
    lastT[n] = t;
    try {
      if (TONES[n]) { const s = TONES[n]; tone(s[0], s[1], s[2], s[3], s[4], t); }
      if (NOISES[n]) { const s = NOISES[n]; noise(s[0], s[1], s[2], t); if (s[3]) tone(s[3], 30, 'sine', .25, s[1], t); }
      if (ARPS[n]) ARPS[n].forEach((f, i) => tone(f, f * 1.01, 'triangle', .06, .35, t + i * .08));
    } catch (e) {}
  }

  // ---------------------------------------------------------- music
  // raag: Bhairav [0,1,4,5,7,8,11], Yaman [0,2,4,6,7,9,11], Darbari-ish [0,2,3,5,7,8,10]
  const SONGS = {
    title:  { bpm: 68,  root: 50, scale: [0, 1, 4, 5, 7, 8, 11], drums: 0, dens: .42, bass: [0, 5, 0, 7] },
    bazaar: { bpm: 86,  root: 52, scale: [0, 1, 4, 5, 7, 8, 11], drums: 1, dens: .55, bass: [0, 5, 7, 0] },
    jungle: { bpm: 78,  root: 50, scale: [0, 3, 5, 7, 10],       drums: 1, dens: .5,  bass: [0, 3, 5, 0] },
    palace: { bpm: 72,  root: 48, scale: [0, 2, 3, 5, 7, 8, 10], drums: 0, dens: .5,  bass: [0, 8, 5, 7] },
    well:   { bpm: 62,  root: 45, scale: [0, 1, 4, 5, 7, 8, 11], drums: 0, dens: .33, bass: [0, 1, 0, 5] },
    boss:   { bpm: 136, root: 45, scale: [0, 1, 4, 5, 7, 8, 11], drums: 2, dens: .7,  bass: [0, 0, 1, 0] },
    end:    { bpm: 66,  root: 53, scale: [0, 2, 4, 7, 9],        drums: 0, dens: .4,  bass: [0, 5, 7, 5] },
    horror: { bpm: 48,  root: 38, scale: [0, 1, 3, 6, 7, 8, 11], drums: 0, dens: .2,  bass: [0, 1, 0, 6] },
    horrorboss: { bpm: 124, root: 38, scale: [0, 1, 3, 6, 7, 8, 11], drums: 2, dens: .6, bass: [0, 1, 6, 1] },
  };
  let song = null, cur = '', step = 0, nextT = 0;
  const phraseCache = {};
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function phrase(id) {
    const key = cur + id;
    if (phraseCache[key]) return phraseCache[key];
    const r = rng(id * 977 + cur.length * 31 + 7), L = song.scale.length, out = [];
    let deg = L;
    for (let i = 0; i < 32; i++) {
      if (r() < song.dens) { deg = Math.max(0, Math.min(L * 2, deg + Math.round((r() - .5) * 4))); out.push(deg); }
      else out.push(-1);
    }
    return (phraseCache[key] = out);
  }
  const degToMidi = d => { const L = song.scale.length; return song.root + 12 * Math.floor(d / L) + song.scale[d % L]; };
  function pluck(t, f, g) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), gn = ac.createGain();
    o1.type = 'triangle'; o2.type = 'sawtooth'; o1.frequency.value = f; o2.frequency.value = f * 1.003;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + .4);
    gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + .01); gn.gain.exponentialRampToValueAtTime(.0001, t + .9);
    o1.connect(lp); o2.connect(lp); lp.connect(gn); gn.connect(musG); gn.connect(delayIn);
    o1.start(t); o2.start(t); o1.stop(t + 1); o2.stop(t + 1);
  }
  function pad(t, m, dur) {
    const lp = ac.createBiquadFilter(), gn = ac.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    gn.gain.setValueAtTime(.0001, t); gn.gain.linearRampToValueAtTime(.045, t + dur * .3); gn.gain.linearRampToValueAtTime(.0001, t + dur * 1.05);
    lp.connect(gn); gn.connect(musG);
    for (const iv of [0, 7, 12]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(m + iv); o.detune.value = (Math.random() - .5) * 12;
      o.connect(lp); o.start(t); o.stop(t + dur * 1.1);
    }
    const b = ac.createOscillator(), bg = ac.createGain(); b.type = 'sine'; b.frequency.value = mf(m - 12);
    bg.gain.setValueAtTime(.0001, t); bg.gain.linearRampToValueAtTime(.09, t + .05); bg.gain.linearRampToValueAtTime(.0001, t + dur);
    b.connect(bg); bg.connect(musG); b.start(t); b.stop(t + dur + .05);
  }
  function drum(t, kind) {
    if (kind === 'dha') {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(55, t + .25);
      g.gain.setValueAtTime(.28, t); g.gain.exponentialRampToValueAtTime(.0001, t + .3);
      o.connect(g); g.connect(musG); o.start(t); o.stop(t + .32);
    } else if (kind === 'na') {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 520;
      g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0001, t + .12);
      o.connect(g); g.connect(musG); o.start(t); o.stop(t + .14);
      noise(3000, .05, .05, t, musG);
    } else noise(6000, .03, .03, t, musG);
  }
  function schedule(st, t) {
    const spb = 60 / song.bpm / 4, bar = Math.floor(st / 16), b = st % 16;
    if (b === 0) pad(t, song.root - 12 + song.bass[bar % song.bass.length], spb * 16);
    if (b % 2 === 0) {
      const ph = phrase(Math.floor(bar / 2) % 4 + (bar % 8 >= 4 ? 10 : 0)), d = ph[(bar % 2) * 16 + b];
      if (d >= 0) pluck(t, mf(degToMidi(d) + 12), .075);
    }
    if (song.drums === 1) {
      if (b === 0 || b === 10) drum(t, 'dha');
      if (b === 6 || b === 12 || b === 14) drum(t, 'na');
    } else if (song.drums === 2) {
      if ([0, 3, 6, 8, 11].includes(b)) drum(t, 'dha');
      if (b % 4 === 2) drum(t, 'na');
      drum(t, 'hat');
    }
  }
  function tick() {
    if (!ac || !song) return;
    const spb = 60 / song.bpm / 4;
    if (nextT < ac.currentTime - .1) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .25) { if (musicOn) schedule(step, nextT); nextT += spb; step++; }
  }
  function play(name) {
    if (cur === name) return;
    cur = name; song = SONGS[name] || null; step = 0;
    if (ac) {
      nextT = ac.currentTime + .15;
      musG.gain.cancelScheduledValues(ac.currentTime);
      musG.gain.setValueAtTime(0, ac.currentTime);
      musG.gain.linearRampToValueAtTime(musicOn ? .5 : 0, ac.currentTime + 1.2);
    }
  }
  function toggleMusic() {
    musicOn = !musicOn; persist();
    if (ac) musG.gain.setTargetAtTime(musicOn ? .5 : 0, ac.currentTime, .1);
    return musicOn;
  }
  return { init, sfx, play, toggleMusic, get musicOn() { return musicOn; } };
})();
