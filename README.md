# زريبه

لعبة Kuhhandel Master أونلاين مع صحابك، بشخصيات من سوق مواشي في الريف المصري.

- `index.html`: اللعبة أونلاين (دخول بالاسم وكلمة السر، أوض بكود، سجل وإحصائيات).
- `manifest.webmanifest` و `sw.js`: تثبيت اللعبة كأبلكيشن على الموبايل والكمبيوتر.
- `play.html`: نسخة تجريبية على جهاز واحد.
- `supabase/functions/_shared/engine.js`: محرك القوانين، بيستخدمه المتصفح والسيرفر.
- `supabase/functions/zariba/index.ts`: دالة السيرفر. `node scripts/bundle-function.mjs` بيعملها ملف واحد في `deploy/` للصق في لوحة Supabase.
- `supabase/migrations/`: الجداول والصلاحيات.

الاختبارات: `npm test`
