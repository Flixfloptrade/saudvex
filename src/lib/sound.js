// Short notification chime, synthesised with the Web Audio API so the app ships
// no audio asset. Used to alert the customer to new support replies and
// notifications.
//
// Browsers only allow audio after the visitor has interacted with the page, so
// an early call stays silent until the first user gesture — that is fine, the
// chime simply starts working once they touch the app.
let ctx = null;

export function playChime() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;

    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    // A gentle two-note "ding-dong" so it reads as a notification, not an error.
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      const at = now + i * 0.16;
      osc.start(at);
      osc.stop(at + 0.36);
    });
  } catch {
    /* audio unavailable or blocked — stay silent */
  }
}
