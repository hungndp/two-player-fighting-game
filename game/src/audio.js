// audio.js — every sound and the music, synthesised live with WebAudio.
// One job: sound. No files, no network, no drawing.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let beat = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  const sfx = {
    hit() { noise(0.12, 0.5, 1800); tone(180, 0.12, 'sine', 0.6, 60); },
    heavy() { noise(0.2, 0.6, 1200); tone(120, 0.22, 'sine', 0.7, 40); },
    block() { tone(520, 0.08, 'square', 0.18, 380); tone(780, 0.06, 'triangle', 0.12); },
    jump() { tone(300, 0.14, 'sine', 0.25, 620); },
    ko() { noise(0.5, 0.7, 900); tone(90, 0.5, 'sawtooth', 0.4, 30); tone(55, 0.6, 'sine', 0.6, 28); },
    bell() { tone(880, 0.5, 'triangle', 0.4); tone(1320, 0.4, 'triangle', 0.25); },
    select() { tone(660, 0.08, 'square', 0.2); tone(990, 0.1, 'square', 0.2); },
  };

  // A driving 8-step loop: bass line, off-beat hats, a sparse lead.
  const BASS = [55, 0, 55, 65.4, 55, 0, 82.4, 73.4];
  const LEAD = [220, 0, 261.6, 0, 329.6, 0, 293.7, 0];
  function startMusic() {
    if (!ensure() || musicTimer) return;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      const i = beat % 8;
      if (BASS[i]) tone(BASS[i], 0.22, 'sawtooth', 0.16);
      if (i % 2 === 1) noise(0.03, 0.08, 6000);
      if (LEAD[i] && beat % 32 < 16) tone(LEAD[i], 0.18, 'triangle', 0.1);
      beat += 1;
    }, 190);
  }

  function stopMusic() {
    if (musicTimer) { window.clearInterval(musicTimer); musicTimer = null; }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, sfx, startMusic, stopMusic, toggleMute, isMuted: () => muted };
}
