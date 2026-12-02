// الاتصال بـ Supabase. المفتاح ده publishable: معمول عشان يتحط في المتصفح، والحماية من صلاحيات الجداول.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const URL = 'https://xjolkyrcltaasltxetgc.supabase.co';
const FUNCTION = 'quick-task'; // اسم دالة السيرفر في لوحة Supabase
const KEY = 'sb_publishable_9mKTqlgt2Lhh8AKia46TYw_m7jG2zk-';
export const sb = createClient(URL, KEY);

// الدخول بالاسم: الإيميل بيتعمل من حروف الاسم عشان Supabase محتاج إيميل
const hex = s => [...new TextEncoder().encode(s.trim().toLowerCase())].map(b => b.toString(16).padStart(2, '0')).join('');
const emailOf = name => `u${hex(name)}@zariba.game`;

const authError = e => {
  const m = e?.message || '';
  if (/invalid login/i.test(m)) return 'الاسم أو كلمة السر غلط. لو أول مرة تلعب اختار "أول مرة ألعب" فوق';
  if (/already registered|already exists/i.test(m)) return 'الاسم ده متاخد. لو ده حسابك اختار "عندي حساب" فوق، ولو لأ جرّب اسم تاني';
  if (/password/i.test(m)) return 'كلمة السر لازم 6 حروف أو أرقام على الأقل';
  if (/rate limit/i.test(m)) return 'محاولات كتير، استنى دقيقة';
  return 'مش قادر أوصل للسيرفر، جرّب تاني';
};

export async function signIn(name, password) {
  const { error } = await sb.auth.signInWithPassword({ email: emailOf(name), password });
  if (error) throw new Error(authError(error));
}
export async function signUp(name, password) {
  const { error } = await sb.auth.signUp({ email: emailOf(name), password, options: { data: { name: name.trim() } } });
  if (error) throw new Error(authError(error));
}
export const signOut = () => sb.auth.signOut();

export async function call(op, body = {}) {
  let timer;
  const late = new Promise((_, no) => (timer = setTimeout(() => no(new Error('السيرفر اتأخر، جرّب تاني')), 20000)));
  const { data, error } = await Promise.race([sb.functions.invoke(FUNCTION, { body: { op, ...body } }), late]).finally(() => clearTimeout(timer));
  if (error) {
    let msg = 'مش قادر أوصل للسيرفر، جرّب تاني';
    try { msg = (await error.context.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  return data;
}

// طلب خفيف يصحّي دالة السيرفر عشان أول حركة ما تستناش
export const warm = () => fetch(`${URL}/functions/v1/${FUNCTION}`, { method: 'OPTIONS' }).catch(() => {});
