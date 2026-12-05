// Tiny synthesized sounds: no audio files, every blip is an oscillator built here.
// Created lazily on the first user gesture, so the page never asks for sound it has no right to.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    pickup() {
      tone(880, 0.12, 'sine', 0.12, 0, 1320);
    },
    scan() {
      tone(523, 0.14, 'triangle', 0.12);
      tone(659, 0.14, 'triangle', 0.12, 0.1);
      tone(784, 0.22, 'triangle', 0.12, 0.2);
    },
    hit() {
      tone(140, 0.25, 'sawtooth', 0.14, 0, 60);
    },
    dock() {
      tone(392, 0.12, 'sine', 0.1);
      tone(587, 0.18, 'sine', 0.1, 0.09);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, i * 0.13));
    },
    lose() {
      tone(330, 0.4, 'sawtooth', 0.1, 0, 110);
      tone(220, 0.5, 'sawtooth', 0.1, 0.25, 70);
    },
  };
}
