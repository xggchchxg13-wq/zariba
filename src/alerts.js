// تنبيه "دورك": صوت قصير، اهتزاز على الموبايل، وعنوان التاب
const KEY = 'zariba.sound';
let on = localStorage.getItem(KEY) !== '0', audio = null, was = false;
const title = document.title;

// المتصفح ما بيسمحش بالصوت غير بعد أول ضغطة
addEventListener('pointerdown', () => {
  try { audio ||= new AudioContext(); if (audio.state !== 'running') audio.resume(); } catch {}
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

// جرس المزاد: رنة مع "واحد" ورنتين مع "اتنين"، عند كل اللي على الترابيزة
function bell(times) {
  if (!on) return;
  navigator.vibrate?.(times > 1 ? [90, 80, 90] : 90);
  if (audio?.state !== 'running') return;
  for (let k = 0; k < times; k++) {
    // نغمتين فوق بعض بتدّي صوت جرس
    [[1046, 0.3], [2093, 0.12]].forEach(([hz, loud]) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + k * 0.24;
      o.type = 'triangle';
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(loud, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (k === times - 1 ? 0.6 : 0.22));
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 0.62);
    });
  }
}

let heard = null;
// بتتنده مع كل رسم للشاشة، وبترن بس لما العدّ يزيد. بترجّع true لو فيه عدّة جديدة
export function callAlert(game, view) {
  const prev = heard;
  if (!game) { heard = null; return false; }
  const calls = view.phase.type === 'auction' ? view.phase.calls : 0;
  heard = { game, at: view.log.length, calls };
  // أول ما تدخل الترابيزة مفيش رنة على عدّة قديمة
  if (prev?.game !== game || !calls || (prev.at === heard.at && calls <= prev.calls)) return false;
  bell(calls);
  return true;
}

export function turnAlert(mine) {
  if (mine === was) return;
  was = mine;
  document.title = mine ? `● دورك! | ${title}` : title;
  if (mine) ring();
}
export const soundOn = () => on;
export function toggleSound() { on = !on; localStorage.setItem(KEY, on ? '1' : '0'); if (on) ring(); }
