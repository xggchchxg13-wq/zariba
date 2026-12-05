// اللعبة كأبلكيشن: تسجيل عامل الخدمة وزرار التثبيت
let prompt = null, changed = () => {};
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; changed(); });
addEventListener('appinstalled', () => { prompt = null; changed(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

export const onInstallChange = fn => (changed = fn);
export const canInstall = () => !standalone() && (!!prompt || ios);
export async function install(toast) {
  // آيفون ما بيدّيش زرار تثبيت، لازم من قايمة المشاركة
  if (!prompt) return toast('في سفاري: دوس زرار المشاركة، وبعدين "إضافة إلى الشاشة الرئيسية"');
  const p = prompt; prompt = null;
  await p.prompt();
  changed();
}
