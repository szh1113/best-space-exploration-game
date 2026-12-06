// Tiny synthesized sound for QELVARN: WebAudio oscillators only, no
// audio files, no network. Everything is created lazily on the first
// user gesture, so the page never needs an autoplay exception.

export function makeAudio() {
  return { ctx: null, master: null, thrustOsc: null, thrustGain: null };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.16;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') audio.ctx.resume();
}

export function setMuted(audio, muted) {
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.16;
}

function blip(audio, freq, seconds, type, slideTo) {
  if (!ensure(audio) || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  gain.gain.setValueAtTime(0.6, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export function playSurvey(audio) {
  blip(audio, 520, 0.12, 'sine');
  setTimeout(() => blip(audio, 780, 0.16, 'sine'), 110);
  setTimeout(() => blip(audio, 1040, 0.22, 'sine'), 230);
}

export function playDock(audio) {
  blip(audio, 180, 0.18, 'triangle', 90);
}

export function playShard(audio) {
  blip(audio, 660, 0.1, 'sine');
  setTimeout(() => blip(audio, 990, 0.1, 'sine'), 90);
  setTimeout(() => blip(audio, 1320, 0.28, 'sine'), 180);
}

export function playWin(audio) {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => blip(audio, f, 0.3, 'triangle'), i * 140);
  });
}

export function playLose(audio) {
  blip(audio, 220, 0.5, 'sawtooth', 110);
}

export function playThud(audio) {
  blip(audio, 140, 0.22, 'sawtooth', 60);
}

export function playClick(audio) {
  blip(audio, 880, 0.05, 'square');
}

export function setThrustSound(audio, on) {
  if (!ensure(audio) || !audio.ctx) return;
  if (on && !audio.thrustOsc) {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    audio.thrustOsc = osc;
    audio.thrustGain = gain;
  } else if (!on && audio.thrustOsc) {
    try {
      audio.thrustOsc.stop();
    } catch {
      // already stopped
    }
    audio.thrustOsc.disconnect();
    audio.thrustGain.disconnect();
    audio.thrustOsc = null;
    audio.thrustGain = null;
  }
}
