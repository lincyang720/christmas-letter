/** Tiny procedural winter chime — no external audio assets. */

let ctx = null;
let unlocked = false;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

export async function unlockAudio() {
  try {
    const c = getCtx();
    if (c.state === 'suspended') {
      await Promise.race([
        c.resume(),
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]);
    }
    unlocked = c.state === 'running';
  } catch {
    unlocked = false;
  }
}

export function playChime(kind = 'seal') {
  if (!unlocked) return;
  try {
    const c = getCtx();
    if (c.state !== 'running') return;
    const now = c.currentTime;
    const notes =
      kind === 'seal'
        ? [523.25, 659.25, 783.99]
        : kind === 'open'
          ? [392.0, 523.25, 659.25, 784.0]
          : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.02 + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45 + i * 0.1);
      o.connect(g);
      g.connect(c.destination);
      o.start(now + i * 0.08);
      o.stop(now + 0.6 + i * 0.1);
    });
  } catch {
    /* ignore */
  }
}
