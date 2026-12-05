// عامل الخدمة: بيخلي اللعبة تتثبّت كأبلكيشن وتفتح أسرع.
// الكود: من النت الأول عشان أي تحديث يوصل على طول (والنسخة المحفوظة لو النت وقع).
// الصور والخطوط: من المحفوظ فورًا، وبتتجدد في الخلفية.
const CACHE = 'zariba-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // طلبات Supabase وأي موقع تاني ما بنلمسهاش
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const page = req.mode === 'navigate';
  if (!page && !/\.(js|css|webp|png|svg|woff2|webmanifest)$/.test(url.pathname)) return;
  const key = page ? url.origin + url.pathname : req;
  const fresh = async options => {
    const res = await fetch(req, options);
    if (res.ok) {
      const copy = res.clone(); // الحفظ في الخلفية، من غير ما الصفحة تستناه
      caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
    }
    return res;
  };
  if (url.pathname.includes('/art/')) {
    e.respondWith((async () => {
      const kept = await caches.match(key);
      if (!kept) return fresh();
      e.waitUntil(fresh().catch(() => {}));
      return kept;
    })());
  } else {
    e.respondWith(fresh({ cache: 'no-cache' }).catch(async () => (await caches.match(key)) || Response.error()));
  }
});
