// خلفية متحركة: art/bg.mp4 (أو bg-mobile.mp4) بيتعرض مكان الصورة ويتعاد. نسختين بيتبادلوا بتلاشي
// في آخر نص ثانية عشان نقطة الإعادة ما تبانش. لو الفيديو ما اشتغلش، الصورة بتفضل.
const FADE = 0.6;
const img = document.querySelector('img.bg');
// الشاشة الطولية (موبايل) ليها فيديو طولي، عشان الجناب ما تتقصش
const tall = matchMedia('(orientation: portrait)');
const source = () => (tall.matches ? 'art/bg-mobile.mp4' : 'art/bg.mp4');

function make(z) {
  const v = document.createElement('video');
  Object.assign(v, { muted: true, playsInline: true, preload: 'auto', className: 'bg', src: source() });
  v.setAttribute('muted', '');
  v.setAttribute('aria-hidden', 'true');
  v.style.cssText = `opacity:0;z-index:${z}`;
  return v;
}

if (img && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let front = make(-1), back = make(-2), swapping = false;
  img.style.zIndex = -3;
  back.preload = 'none';
  img.after(back, front);

  front.addEventListener('playing', () => { front.style.opacity = 1; }, { once: true });
  front.addEventListener('error', () => { front.remove(); back.remove(); });

  function tick(e) {
    const v = e.target;
    if (v !== front || swapping || !v.duration || v.currentTime < v.duration - FADE) return;
    swapping = true;
    const next = back;
    next.currentTime = 0;
    next.play().then(() => {
      // الجديد يظهر فوق القديم بالتدريج، والقديم يفضل ظاهر تحته
      v.style.zIndex = -2; v.style.transition = 'none';
      next.style.zIndex = -1; next.style.transition = `opacity ${FADE}s linear`;
      next.style.opacity = 1;
      front = next; back = v;
      setTimeout(() => { v.pause(); v.style.opacity = 0; swapping = false; }, FADE * 1000 + 50);
    }).catch(() => { swapping = false; v.loop = true; });
  }
  for (const v of [front, back]) {
    v.addEventListener('timeupdate', tick);
    // احتياطي لو التحديثات اتأخرت والفيديو خلص
    v.addEventListener('ended', () => { if (v === front) { v.currentTime = 0; v.play().catch(() => {}); } });
  }
  // لو الموبايل اتلف، بدّل الفيديو
  tall.addEventListener('change', () => {
    back.pause(); back.style.opacity = 0; back.src = source();
    front.src = source(); front.style.opacity = 1; if (!document.body.classList.contains('still')) front.play().catch(() => {});
  });
  // أثناء اللعب (body.still) الفيديو يقف ويختفي وتبان الصورة الثابتة، عشان ما يشتتش
  const still = () => document.body.classList.contains('still');
  new MutationObserver(() => {
    if (still()) { front.pause(); back.pause(); }
    else if (front.paused) front.play().catch(() => {});
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (!still()) front.play().catch(() => { front.remove(); back.remove(); });
}
