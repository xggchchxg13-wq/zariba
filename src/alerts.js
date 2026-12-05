// تنبيه "دورك": صوت قصير، اهتزاز على الموبايل، وعنوان التاب
const KEY = 'zariba.sound';
let on = localStorage.getItem(KEY) !== '0', audio = null, was = false;
const title = document.title;

// المتصفح ما بيسمحش بالصوت غير بعد أول ضغطة
addEventListener('pointerdown', () => {
  try { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch {}
}, { passive: true });

function ring() {
  if (!on) return;
  navigator.vibrate?.([120, 60, 120]);
  if (audio?.state !== 'running') return;
  [660, 880].forEach((hz, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.14;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.24);
  });
}

export function turnAlert(mine) {
  if (mine === was) return;
  was = mine;
  document.title = mine ? `● دورك! | ${title}` : title;
  if (mine) ring();
}
export const soundOn = () => on;
export function toggleSound() { on = !on; localStorage.setItem(KEY, on ? '1' : '0'); if (on) ring(); }
