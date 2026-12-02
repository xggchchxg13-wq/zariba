// خلفية متحركة: لو art/bg.mp4 موجود بيتعرض مكان الصورة ويتعاد، ولو مش موجود الصورة بتفضل.
const img = document.querySelector('img.bg');
if (img && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const v = document.createElement('video');
  Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true, className: 'bg', poster: img.src });
  v.setAttribute('aria-hidden', 'true');
  v.addEventListener('playing', () => img.replaceWith(v), { once: true });
  v.src = 'art/bg.mp4';
  v.style.opacity = 0;
  v.addEventListener('playing', () => (v.style.opacity = 1), { once: true });
  img.after(v);
  v.addEventListener('error', () => v.remove());
  v.play().catch(() => v.remove());
}
