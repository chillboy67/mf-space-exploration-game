// Synthesised sound effects — no audio files, no network. A tiny WebAudio
// helper: scan chirps, discovery chimes, drill ticks and a soft thrust hum.
export function createAudio() {
  let context = null;
  let enabled = true;
  let hum = null;

  function ensure() {
    if (!context) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        context = new AC();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
    gain.gain.setValueAtTime(volume || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    scan() {
      tone(520, 0.35, 'sine', 0.1, 1180);
    },
    flare() {
      tone(220, 0.5, 'sawtooth', 0.1, 90);
    },
    discovery() {
      tone(660, 0.18, 'triangle', 0.14);
      setTimeout(() => tone(880, 0.22, 'triangle', 0.14), 110);
      setTimeout(() => tone(1320, 0.3, 'triangle', 0.12), 230);
    },
    pickup() {
      tone(740, 0.12, 'square', 0.07, 990);
    },
    damage() {
      tone(160, 0.25, 'sawtooth', 0.14, 70);
    },
    click() {
      tone(440, 0.06, 'sine', 0.08);
    },
    drill() {
      tone(220, 0.08, 'square', 0.05, 180);
    },
    thrust(on) {
      const ac = ensure();
      if (!ac) return;
      if (on && !hum) {
        hum = ac.createOscillator();
        const gain = ac.createGain();
        hum.type = 'sawtooth';
        hum.frequency.setValueAtTime(52, ac.currentTime);
        gain.gain.setValueAtTime(0.035, ac.currentTime);
        hum.connect(gain);
        gain.connect(ac.destination);
        hum.start();
        hum._gain = gain;
      } else if (!on && hum) {
        try {
          hum._gain.gain.setTargetAtTime(0, ac.currentTime, 0.05);
          hum.stop(ac.currentTime + 0.2);
        } catch {
          // Already stopped.
        }
        hum = null;
      }
    },
  };
}
