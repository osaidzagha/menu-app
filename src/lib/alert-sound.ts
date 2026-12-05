"use client";

// Short synthesized chimes (no audio files). Orders and table requests sound different.
export function createAlertAudio() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();

  function tone(freq: number, start: number, length: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + length + 0.05);
  }

  return {
    ctx,
    resume: () => ctx.resume(),
    order() {
      tone(880, 0, 0.18);
      tone(1175, 0.22, 0.28);
    },
    /** One soft note for an order waiting for payment. Plays once, never loops. */
    unpaid() {
      tone(523, 0, 0.35);
    },
    request() {
      tone(660, 0, 0.15);
      tone(660, 0.2, 0.15);
      tone(660, 0.4, 0.15);
    },
  };
}
export type AlertAudio = ReturnType<typeof createAlertAudio>;
