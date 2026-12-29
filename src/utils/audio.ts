export function playCheckInChime(type: 'success' | 'warning' | 'error' = 'success'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tone = (freq: number, start: number, dur: number, gainVal = 0.14) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'error' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (type === 'success') {
      tone(587.33, 0, 0.12, 0.14);
      tone(880, 0.11, 0.22, 0.16);
    } else if (type === 'warning') {
      tone(523.25, 0, 0.14, 0.14);
      tone(659.25, 0.13, 0.18, 0.14);
    } else {
      tone(280, 0, 0.16, 0.1);
      tone(210, 0.15, 0.22, 0.1);
    }
  } catch {
    // Abaikan jika browser memblokir autoplay audio sebelum interaksi
  }
}
