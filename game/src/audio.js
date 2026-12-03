// Synthesized sounds, no audio files: a tiny WebAudio helper that plays
// short oscillator blips. Everything is lazy (created on the first user
// gesture) and guarded, so a browser without audio — or a headless run —
// simply stays silent.
export function createAudio() {
  return { ctx: null, muted: false };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
  } catch {
    return null;
  }
  return audio.ctx;
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

export function playCoin(audio) {
  blip(audio, 1320, 0.09, 'sine', 0.10);
  setTimeout(() => blip(audio, 1760, 0.12, 'sine', 0.08), 60);
}

export function playPop(audio) {
  blip(audio, 520, 0.08, 'triangle', 0.12, 780);
}

export function playBuild(audio) {
  blip(audio, 220, 0.12, 'triangle', 0.14, 440);
  setTimeout(() => blip(audio, 660, 0.14, 'triangle', 0.10), 90);
}

export function playChime(audio) {
  blip(audio, 523, 0.25, 'sine', 0.10);
  setTimeout(() => blip(audio, 659, 0.25, 'sine', 0.10), 140);
  setTimeout(() => blip(audio, 784, 0.4, 'sine', 0.10), 280);
}

export function playError(audio) {
  blip(audio, 180, 0.15, 'sawtooth', 0.06, 120);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
}
