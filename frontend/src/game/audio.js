// Web Audio chiptune engine + SFX, plus the 4 preloaded voice clips
let ctx = null;
let master; let musicG; let sfxG; let voiceG; let noiseBuf;
const MUSIC_VOL = 0.32;

// --- Voice clips: fetched at load, decoded once the AudioContext is unlocked ---
const VOICE_LEN = [5, 2.8, 5, 3.9, 3.6, 0.9, 2.4];
const rawVoices = ['dialogue_1', 'dialogue_2', 'dialogue_3', 'dialogue_5', 'bark_saat_crore', 'bark_aag', 'bark_main_amitabh'].map((f) => fetch(`${process.env.PUBLIC_URL || ''}/assets/voice/${f}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
const voiceBufs = [];
let voiceReady = [];
let voice = null;
function decodeVoices() {
  voiceReady = rawVoices.map((p, i) => p.then((ab) => ab && new Promise((res) => {
    const done = (b) => { voiceBufs[i] = b; res(); };
    const r = ctx.decodeAudioData(ab, done, () => res());
    if (r && r.catch) r.catch(() => res());
  })));
}
export const BARK_SAAT = 4;
export const BARK_AAG = 5;
export const VOICE_INTRO = 6;
export const voiceBusy = () => !!voice;
export const voiceDone = () => (voice ? voice.done : Promise.resolve());
// Plays clip i once (ignores calls while one is playing); music ducks to `duck` meanwhile
export function playVoice(i, duck = 0.2) {
  if (voice) return voice.done;
  let resolve; const done = new Promise((r) => { resolve = r; });
  let src = null; let timer = null;
  const finish = () => {
    if (!voice || voice.done !== done) return;
    voice = null; clearTimeout(timer);
    if (musicG) { musicG.gain.cancelScheduledValues(ctx.currentTime); musicG.gain.setTargetAtTime(MUSIC_VOL, ctx.currentTime, 0.25); }
    resolve();
  };
  voice = { done, stop: () => { try { if (src) src.stop(); } catch (_) { /* ignore */ } finish(); } };
  const start = () => {
    if (!voice || voice.done !== done) return;
    const buf = ctx && voiceBufs[i];
    if (!buf) { timer = setTimeout(finish, VOICE_LEN[i] * 1000); return; }
    src = ctx.createBufferSource(); src.buffer = buf; src.connect(voiceG); src.onended = finish;
    musicG.gain.cancelScheduledValues(ctx.currentTime); musicG.gain.setTargetAtTime(MUSIC_VOL * duck, ctx.currentTime, 0.05);
    src.start();
    timer = setTimeout(finish, buf.duration * 1000 + 400);
  };
  // First tap on iOS: the clip may still be decoding, so wait briefly for it
  if (ctx && !voiceBufs[i] && voiceReady[i]) Promise.race([voiceReady[i], new Promise((r) => setTimeout(r, 1500))]).then(start);
  else start();
  return done;
}
export function stopVoice() { if (voice) voice.stop(); }
let muted = localStorage.getItem('dhish_mute') === '1';
let seq = null; let timer = null; let pending = null;

export const isMuted = () => muted;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
    musicG = ctx.createGain(); musicG.gain.value = MUSIC_VOL; musicG.connect(master);
    sfxG = ctx.createGain(); sfxG.gain.value = 0.75; sfxG.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    voiceG = ctx.createGain(); voiceG.gain.value = 1.6; voiceG.connect(master);
    decodeVoices();
    if (pending) { const p = pending; pending = null; playMusic(p); }
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  localStorage.setItem('dhish_mute', muted ? '1' : '0');
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.02);
  return muted;
}

const mf = (m) => 440 * 2 ** ((m - 69) / 12);

function tone(f, t, dur, type = 'square', vol = 0.2, dest = sfxG, slide = null, attack = 0.004) {
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
  return o;
}

function noise(t, dur, vol, ftype, freq, dest = sfxG, q = 1, slide = null) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

const now = () => ctx.currentTime + 0.005;
const ok = () => ctx && !muted;
let lastPop = 0;

export const sfx = {
  pop() {
    if (!ok()) return; const t = now(); if (t - lastPop < 0.04) return; lastPop = t;
    tone(620, t, 0.08, 'square', 0.12, sfxG, 160); noise(t, 0.04, 0.12, 'highpass', 2500);
  },
  burst() { if (!ok()) return; const t = now(); noise(t, 0.14, 0.22, 'bandpass', 1400, sfxG, 0.8, 300); tone(260, t, 0.09, 'triangle', 0.14, sfxG, 70); },
  pickup() { if (!ok()) return; const t = now(); [880, 1175, 1568, 1760].forEach((f, i) => tone(f, t + i * 0.045, 0.12, 'triangle', 0.16)); },
  kheer() {
    if (!ok()) return; const t = now();
    noise(t, 0.26, 0.2, 'bandpass', 450, sfxG, 5, 2200);
    tone(300, t, 0.24, 'sine', 0.14, sfxG, 820, 0.03);
    [988, 1319, 1760].forEach((f, i) => tone(f, t + 0.28 + i * 0.06, 0.1, 'square', 0.08));
  },
  coin() { if (!ok()) return; const t = now(); tone(1319, t, 0.05, 'square', 0.07); tone(1976, t + 0.05, 0.12, 'square', 0.07); },
  kettle() {
    if (!ok()) return; const t = now();
    const o = ctx.createOscillator(); const g = ctx.createGain(); const l = ctx.createOscillator(); const lg = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2300, t + 0.5);
    l.frequency.value = 18; lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    o.connect(g); g.connect(sfxG); o.start(t); l.start(t); o.stop(t + 0.8); l.stop(t + 0.8);
    noise(t, 0.6, 0.05, 'highpass', 5000);
  },
  horn() {
    if (!ok()) return; const t = now();
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(sfxG);
    [233, 277, 349].forEach((fr) => {
      const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = fr;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.06); g.gain.setValueAtTime(0.06, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      o.connect(g); g.connect(f); o.start(t); o.stop(t + 1.05);
    });
  },
  shatter() {
    if (!ok()) return; const t = now(); noise(t, 0.6, 0.3, 'highpass', 3500);
    for (let i = 0; i < 12; i += 1) tone(2800 + Math.random() * 3500, t + Math.random() * 0.4, 0.06, 'sine', 0.06);
  },
  hurt() { if (!ok()) return; const t = now(); tone(440, t, 0.22, 'square', 0.16, sfxG, 90); },
  die() { if (!ok()) return; const t = now(); [660, 520, 400, 300, 200].forEach((f, i) => tone(f, t + i * 0.09, 0.12, 'square', 0.12)); },
  drum() { if (!ok()) return; const t = now(); tone(150, t, 0.45, 'sine', 0.5, sfxG, 45); noise(t, 0.18, 0.35, 'lowpass', 900, sfxG, 1, 120); tone(90, t + 0.12, 0.3, 'sine', 0.3, sfxG, 40); },
  jump() { if (!ok()) return; tone(260, now(), 0.1, 'square', 0.06, sfxG, 640); },
  boom() { if (!ok()) return; const t = now(); noise(t, 0.7, 0.4, 'lowpass', 1200, sfxG, 1, 120); tone(140, t, 0.5, 'triangle', 0.25, sfxG, 35); },
  clink() { if (!ok()) return; const t = now(); tone(2400, t, 0.09, 'triangle', 0.1); tone(3600, t, 0.07, 'sine', 0.06); },
  tick() { if (!ok()) return; tone(1400, now(), 0.02, 'square', 0.025); },
  select() { if (!ok()) return; const t = now(); tone(660, t, 0.06, 'square', 0.08); tone(990, t + 0.06, 0.08, 'square', 0.08); },
  splash() { if (!ok()) return; noise(now(), 0.5, 0.3, 'lowpass', 2500, sfxG, 1, 300); },
  buzz() { if (!ok()) return; const t = now(); tone(110, t, 0.35, 'sawtooth', 0.05); tone(113, t, 0.35, 'square', 0.03); noise(t, 0.3, 0.05, 'bandpass', 3000); },
  zap() { if (!ok()) return; const t = now(); noise(t, 0.25, 0.2, 'bandpass', 2000, sfxG, 2); tone(900, t, 0.2, 'sawtooth', 0.08, sfxG, 120); },
  steam() { if (!ok()) return; noise(now(), 0.7, 0.07, 'highpass', 3000); },
  clear() { if (!ok()) return; const t = now(); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.2, 'square', 0.1)); },
  sting() {
    if (!ok()) return; const t = now();
    noise(t, 1.4, 0.35, 'lowpass', 900, sfxG, 1, 80); tone(98, t, 1.4, 'triangle', 0.35, sfxG, 41);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; f.connect(sfxG);
    [[220, 233], [277, 262], [330, 311]].forEach(([a, b], i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(a, t + 0.05); o.frequency.linearRampToValueAtTime(b, t + 1.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07 - i * 0.01, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(g); g.connect(f); o.start(t); o.stop(t + 1.6);
    });
    noise(t + 0.02, 1.2, 0.12, 'highpass', 6000);
  },
  taunt() { if (!ok()) return; const t = now(); tone(160, t, 0.15, 'sawtooth', 0.06, sfxG, 120); tone(130, t + 0.15, 0.2, 'sawtooth', 0.06, sfxG, 90); },
};

// --- Music ---
const r = (s) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : parseInt(x, 10)));
const TRACKS = {
  title: {
    bpm: 100, root: 50, prog: [0, 0, 5, 3],
    bass: r('0 . . 0 12 . 0 . 10 . . 7 . 5 7 .  0 . . 0 12 . 0 . 3 . 5 . 7 . 10 .'),
    lead: r('12 . 15 . 17 . 19 . . . 17 15 . 12 . .  15 . 17 . 19 . 22 . 19 . . 17 15 . . .'),
    drum: 'D..tD.t.D..tD.ttD..tD.t.D.t.DttS',
  },
  dock: {
    bpm: 118, root: 45, prog: [0, 0, 5, 7],
    bass: r('0 . 0 12 . 0 10 . 0 . 0 12 . 7 5 3  0 . 0 12 . 0 10 . 0 . 3 . 5 . 7 .'),
    lead: r('12 . . 13 . 16 . 17 . . 19 . 17 16 13 .  12 . . . 19 . 20 . 19 . 17 . 16 . 13 .'),
    drum: 'D.htD.hSD.htDhhSD.htD.hSDDhtDhSS',
  },
  train: {
    bpm: 134, root: 48, prog: [0, 0, 3, 5],
    bass: r('0 . 0 . 7 . 0 . 10 . 0 . 7 . 5 .  0 . 0 . 7 . 0 . 3 . 5 . 7 . 10 .'),
    lead: r('19 . 17 19 . 15 . 12 . . 15 17 19 . 22 .  24 . 22 19 . 17 . 15 . 17 . 15 12 . . .'),
    drum: 'D.tDt.DtD.tDtDDtD.tDt.DtDDtDtSDS',
  },
  mill: {
    bpm: 112, root: 43, prog: [0, 3, 0, 5],
    bass: r('0 . 12 . 0 . 12 0 . 10 . 7 . 10 12 .  0 . 12 . 0 . 12 0 3 . 5 . 6 . 7 .'),
    lead: r('12 . . 14 15 . 14 12 . . 10 . 12 . . .  15 . . 17 19 . 17 15 . 14 . 12 . 10 . .'),
    drum: 'D.h.S.hDD.h.S.hhD.h.S.hDD.hDS.Sh',
  },
  boss: {
    bpm: 152, root: 46, prog: [0, 1, 0, 6],
    bass: r('0 0 12 0 0 12 1 13 0 0 12 0 6 . 7 .  0 0 12 0 0 12 1 13 0 0 12 0 6 7 8 7'),
    lead: r('24 . 23 . 24 . 25 . 24 . . . 19 . 18 .  24 . 23 . 24 . 28 . 27 . 25 . 24 . 19 .'),
    drum: 'DhSDDhShDhSDDSSSDhSDDhShDhSDSDSS',
  },
};

function drum(ch, t) {
  if (ch === 'D') { tone(120, t, 0.22, 'sine', 0.5, musicG, 50); noise(t, 0.03, 0.2, 'lowpass', 900, musicG); }
  else if (ch === 'd') tone(170, t, 0.12, 'sine', 0.35, musicG, 90);
  else if (ch === 't') { noise(t, 0.06, 0.22, 'bandpass', 2600, musicG, 3); tone(520, t, 0.04, 'triangle', 0.08, musicG, 400); }
  else if (ch === 'h') noise(t, 0.03, 0.07, 'highpass', 7000, musicG);
  else if (ch === 'S') { noise(t, 0.12, 0.22, 'bandpass', 1800, musicG); tone(210, t, 0.06, 'triangle', 0.12, musicG, 120); }
}

function bass(m, t, st) {
  const o = ctx.createOscillator(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.value = mf(m);
  f.type = 'lowpass'; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(260, t + st * 1.6); f.Q.value = 6;
  g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + st * 1.9);
  o.connect(f); f.connect(g); g.connect(musicG); o.start(t); o.stop(t + st * 2);
}

function schedule() {
  if (!seq || !ctx) return;
  const tr = TRACKS[seq.name]; const st = 60 / tr.bpm / 4;
  while (seq.next < ctx.currentTime + 0.12) {
    const i = seq.step % 32; const loop = Math.floor(seq.step / 32);
    const tp = tr.prog[loop % tr.prog.length];
    const t = seq.next;
    if (tr.bass[i] !== null) bass(tr.root + tr.bass[i] + tp, t, st);
    if (loop % 4 !== 0 || seq.name === 'boss') {
      const n = tr.lead[i];
      if (n !== null) { tone(mf(tr.root + 12 + n + tp), t, st * 1.7, 'square', 0.05, musicG); tone(mf(tr.root + 24 + n + tp), t, st * 0.8, 'triangle', 0.025, musicG); }
    }
    drum(tr.drum[i], t);
    seq.next += st; seq.step += 1;
  }
}

export function playMusic(name) {
  if (!ctx) { pending = name; return; }
  if (seq && seq.name === name) return;
  stopMusic();
  seq = { name, step: 0, next: ctx.currentTime + 0.08 };
  timer = setInterval(schedule, 25);
}

export function stopMusic() {
  pending = null;
  if (timer) clearInterval(timer);
  timer = null; seq = null;
}
