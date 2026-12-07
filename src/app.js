// زريبه أونلاين: الدخول، الأوض، الترابيزة، والسجل.
import { sb, signIn, signUp, signOut, call, warm } from './net.js';
import { tableHTML, tableClick, bindBidInput, bindDrag, splash, actorOf, esc } from './table.js';
import { openHelp } from './help.js';
import { turnAlert, callAlert, soundOn, toggleSound } from './alerts.js';
import { canInstall, install, onInstallChange } from './install.js';
import { NAME, DEFAULT_OPTIONS } from './engine.js';

const app = document.getElementById('app');
const ui = { picked: new Set(), draft: null };
const S = { user: null, name: '', route: 'home', authMode: 'in', room: null, view: null, games: null, stats: null, live: [], detail: null, busy: false, err: '', avatars: {}, picking: false, online: null, viewAt: 0, leaving: false };
// نفس المدة اللي السيرفر بيسمح بعدها نقفل جيم واقف
const IDLE_MS = 3 * 60 * 1000;
const isOnline = id => !S.online || id === S.user.id || S.online.includes(id);
const nameList = players => players.map(p => p.name).join(' و ');
const stalled = () => S.room?.status === 'playing' && S.view && S.view.phase.type !== 'over' && Date.now() - S.viewAt > IDLE_MS;
let roomChannel = null, viewChannel = null;

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}
// صور الحساب: من حيوانات اللعبة بس
const AVATARS = ['rooster', 'goose', 'cat', 'dog', 'sheep', 'goat', 'donkey', 'pig', 'cow', 'horse', 'rat'];
const AVATAR_NAME = { ...NAME };
// صورة اللاعب أو أول حرف من اسمه لو لسه ما اختارش
function faceHTML(id, name) {
  const a = S.avatars[id];
  return a ? `<span class="face pic pf av-${a}"><img src="art/${a}.webp" alt=""></span>` : `<span class="face">${esc(name[0])}</span>`;
}
const roomFromUrl = () => new URLSearchParams(location.search).get('room')?.toUpperCase() || null;
function setUrlRoom(code) {
  const u = new URL(location.href);
  code ? u.searchParams.set('room', code) : u.searchParams.delete('room');
  history.replaceState(null, '', u);
}
const shareLink = code => { const u = new URL(location.href); u.search = `?room=${code}`; return u.href; };

// ---------- الشاشات ----------
function loginHTML() {
  return `<form class="setup" id="login" aria-labelledby="t">
    <h1 class="logo" id="t"><span class="wordmark">زريبه</span></h1>
    <p>${roomFromUrl() ? `صحابك مستنيينك في أوضة ${esc(roomFromUrl())}. ادخل الأول.` : 'يلا نزرب!'}</p>
    <div class="tabs" role="tablist">
      <button type="button" role="tab" data-auth="in" aria-selected="${S.authMode === 'in'}">عندي حساب</button>
      <button type="button" role="tab" data-auth="up" aria-selected="${S.authMode === 'up'}">أول مرة ألعب</button>
    </div>
    <div class="names">
      <label><span class="face">ا</span><input name="name" maxlength="14" autocomplete="username" placeholder="اسمك في اللعبة" aria-label="الاسم" required></label>
      <label><span class="face">س</span><input name="pass" type="password" minlength="6" autocomplete="current-password" placeholder="${S.authMode === 'up' ? 'اختار كلمة سر (6 على الأقل)' : 'كلمة السر'}" aria-label="كلمة السر" required></label>
    </div>
    <p class="err" role="alert">${esc(S.err)}</p>
    <button class="btn">${S.authMode === 'up' ? 'اعمل الحساب وادخل' : 'ادخل'}</button>
    <button type="button" class="btn q" data-help>إزاي تلعب؟</button>
  </form>`;
}

function accountHTML() {
  const mine = S.avatars[S.user.id];
  return `<div class="account">
    <button class="me-btn" data-go="pick" aria-expanded="${S.picking}" aria-controls="acct">${faceHTML(S.user.id, S.name)}<span>${esc(S.name)}</span><i class="caret" aria-hidden="true"></i></button>
    ${S.picking ? `<section class="acct" id="acct" aria-label="حسابك">
      <div class="acct-head">${faceHTML(S.user.id, S.name)}<div><b>${esc(S.name)}</b><small>${mine ? AVATAR_NAME[mine] : 'لسه ما اخترتش صورة'}</small></div></div>
      <p>اختار صورتك</p>
      <div class="avatars">${AVATARS.map(a => `<button data-avatar="${a}" aria-pressed="${mine === a}" aria-label="${AVATAR_NAME[a]}"><span class="pf av-${a}"><img src="art/${a}.webp" alt=""></span></button>`).join('')}</div>
      <button class="btn q wide" data-go="logout">خروج</button>
    </section>` : ''}
  </div>`;
}

function homeHTML() {
  const g = S.games;
  const st = S.stats && { ...S.stats, rate: S.stats.played ? Math.round((S.stats.wins / S.stats.played) * 100) : 0 };
  return `<header class="bar">${accountHTML()}</header>
  <main class="lobby-home">
    <h1 class="hero"><span class="wordmark">زريبه</span><span class="tag">يلا نزرب!</span></h1>
    <section class="play" aria-label="العب">
      ${S.live.map(r => `<button class="btn r big" data-resume="${r.code}">ارجع للجيم<small>أوضة ${esc(r.code)} مع ${esc(nameList(r.players.filter(p => p.id !== S.user.id)))}</small></button>`).join('')}
      <button class="btn big" data-go="create">اعمل أوضة جديدة</button>
      <div class="or"><span>أو ادخل أوضة صاحبك</span></div>
      <form class="join" id="join"><input name="code" class="code-in" maxlength="5" placeholder="الكود" aria-label="كود الأوضة" autocapitalize="characters" autocomplete="off"><button class="btn g">ادخل</button></form>
      <p class="err" role="alert">${esc(S.err)}</p>
      <div class="row"><button class="btn q" data-help>إزاي تلعب؟</button>${canInstall() ? '<button class="btn g" data-install>نزّل اللعبة على جهازك</button>' : ''}</div>
    </section>
    <section class="record" aria-label="سجلك">
      ${!g ? '<p class="muted">بيحمّل سجلك…</p>' : `
      <div class="stats"><div><b>${st.played}</b><span>جيم</span></div><div><b>${st.wins}</b><span>مكسب</span></div><div><b>${st.rate}%</b><span>نسبة المكسب</span></div></div>
      ${g.length ? `<h2>آخر جيمات</h2><ol class="games">${g.map(x => { const won = x.winner_ids.includes(S.user.id); return `<li><button data-game="${x.id}" class="${won ? 'won' : ''}"><span class="faces">${x.players.slice(0, 6).map(p => faceHTML(p.id, p.name)).join('')}</span><span class="who-played">${x.players.map(p => esc(p.name)).join('، ')}</span><small>${won ? 'كسبت' : 'خسرت'}، ${new Date(x.ended_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}</small></button></li>`; }).join('')}</ol>` : '<p class="muted">لسه ما لعبتش. اعمل أوضة وابعت الكود لصحابك.</p>'}`}
    </section>
  </main>`;
}

function lobbyHTML() {
  const r = S.room, host = r.host === S.user.id;
  return `<header class="top"><span class="mark">زريبه</span><div class="seats"><button class="chip" data-help>إزاي تلعب؟</button><button class="chip" data-go="leave">اخرج من الأوضة</button></div></header>
  <main class="home"><section class="setup">
    <p>كود الأوضة</p>
    <div class="code">${esc(r.code)}</div>
    <button class="btn q" data-go="copy">انسخ لينك الدعوة</button>
    <ol class="lobby">${r.players.map(p => `<li class="${isOnline(p.id) ? '' : 'away'}">${faceHTML(p.id, p.name)}${esc(p.name)}<i class="dot" title="${isOnline(p.id) ? 'متصل' : 'مش متصل'}"></i><small>${[p.id === r.host ? 'صاحب الأوضة' : '', isOnline(p.id) ? '' : 'مش متصل'].filter(Boolean).join('، ')}</small>${host && p.id !== S.user.id ? `<button class="chip" data-kick="${p.id}" aria-label="شيل ${esc(p.name)}">شيل</button>` : ''}</li>`).join('')}</ol>
    <p>${r.players.length} من 6 لاعبين${r.players.length < 3 ? '، محتاجين 3 على الأقل' : ''}</p>
    ${host ? `<button class="btn" data-go="start">ابدأ الجيم</button>` : '<p>مستنيين صاحب الأوضة يبدأ.</p>'}
    <p class="err" role="alert">${esc(S.err)}</p>
  </section></main>`;
}

function gameHTML() {
  const r = S.room, v = S.view;
  v.overActions = `<p>في الأوضة دلوقتي: ${esc(nameList(r.players))}</p><div class="row">${r.host === S.user.id ? '<button class="btn" data-go="again">جيم تاني بنفس الناس</button>' : '<p>صاحب الأوضة يقدر يبدأ جيم تاني.</p>'}<button class="btn q" data-go="home">الرئيسية</button></div>`;
  ui.face = faceHTML;
  ui.online = isOnline;
  return tableHTML(v, S.user.id, ui, `<span>أوضة ${esc(r.code)}</span>${stalled() ? '<button class="chip warn" data-go="end">الجيم واقف؟ اقفله</button>' : ''}<button class="chip" data-help aria-label="إزاي تلعب">؟</button><button class="chip" data-sound aria-pressed="${soundOn()}" aria-label="صوت التنبيه">${soundOn() ? '🔔' : '🔕'}</button><button class="chip" data-go="home">الرئيسية</button>`);
}

function detailHTML() {
  const g = S.detail;
  const nameOf = id => esc(g.players.find(p => p.id === id)?.name ?? '');
  const sorted = g.scores.slice().sort((a, b) => b.total - a.total);
  return `<header class="top"><span class="mark">زريبه</span><div class="seats"><button class="chip" data-go="home">رجوع</button></div></header>
  <main class="home"><section class="setup">
    <h2 class="logo small">${g.winner_ids.map(nameOf).join(' و ')} كسب${g.winner_ids.length > 1 ? 'وا' : ''}</h2>
    <p>${new Date(g.started_at).toLocaleString('ar-EG')}</p>
    <ol class="scores">${sorted.map(s => `<li class="${g.winner_ids.includes(s.id) ? 'win' : ''}"><span>${nameOf(s.id)}<br><small>${s.sets.map(a => NAME[a]).join('، ') || 'مفيش طقم كامل'}${s.ratPenalty ? `، الفيران شالت ${NAME[s.ratPenalty]}` : ''}</small></span><b>${s.total}</b></li>`).join('')}</ol>
  </section></main>`;
}

function render() {
  const keepFocus = document.activeElement?.name;
  if (!S.user) app.innerHTML = loginHTML();
  else if (S.route === 'detail' && S.detail) app.innerHTML = detailHTML();
  // أوضة خلص جيمها وإنت لسه داخلها جديد: تستنى في الانتظار الجيم الجاي
  else if (S.room && (S.room.status === 'lobby' || (S.room.status === 'done' && !S.view))) app.innerHTML = lobbyHTML();
  else if (S.room && S.view) app.innerHTML = gameHTML();
  else app.innerHTML = homeHTML();
  const stageCard = app.querySelector('.card.stage');
  const face = stageCard?.querySelector('img')?.getAttribute('src') || '';
  if (face && face === render.face) stageCard.style.animation = 'none';
  render.face = face;
  // أول ما مقايضة أو فار يبدأ، انزل للمشهد لوحدك
  const scene = app.querySelector('.duel h2, .ratpit h2, .arena.auction h2')?.textContent || '';
  if (scene && scene !== render.scene) app.querySelector('.duel, .ratpit, .arena.auction').scrollIntoView({ block: 'end', behavior: 'smooth' });
  render.scene = scene;
  // "يلا نزرب!" أول ما تدخل ترابيزة جيم
  const seated = app.querySelector('main.table') ? S.view?.gameId : null;
  if (seated && seated !== render.seated) splash();
  render.seated = seated;
  turnAlert(!!seated && S.view.phase.type !== 'over' && actorOf(S.view) === S.user.id);
  if (callAlert(seated, S.view)) app.querySelector('.now')?.classList.add('ding');
  render.idle = !!stalled();
  if (keepFocus) app.querySelector(`[name="${keepFocus}"]`)?.focus();
}

// ---------- البيانات ----------
async function loadAvatars(ids) {
  const want = ids.filter(Boolean);
  if (!want.length) return;
  const { data } = await sb.from('profiles').select('id,avatar').in('id', want);
  for (const p of data || []) S.avatars[p.id] = p.avatar;
}
async function loadGames() {
  const me = S.user.id;
  const finished = (cols, opts) => sb.from('games').select(cols, opts).contains('player_ids', [me]).not('ended_at', 'is', null);
  const count = () => finished('id', { count: 'exact', head: true });
  const [list, played, wins, live] = await Promise.all([
    finished('id,players,ended_at,winner_ids').order('ended_at', { ascending: false }).limit(8),
    count(),
    count().contains('winner_ids', [me]),
    // جيمات لسه شغالة وإنت فيها، عشان تقدر ترجعلها
    sb.from('rooms').select('code,players').eq('status', 'playing').contains('players', JSON.stringify([{ id: me }])).order('updated_at', { ascending: false }).limit(3),
  ]);
  if (S.user?.id !== me) return;
  S.games = list.data || [];
  S.stats = { played: played.count || 0, wins: wins.count || 0 };
  S.live = live.data || [];
  // الصور اللي عندنا خلاص مش بنطلبها تاني
  await loadAvatars([...new Set(S.games.flatMap(x => x.players.map(p => p.id)))].filter(id => !(id in S.avatars)));
  render();
}
// نشيل من الاختيار الورق اللي مبقاش معانا، ونفضّي كل حاجة مع بداية دور جديد
function keepPicks(view) {
  const mine = new Set((view.players.find(p => p.id === S.user.id)?.money || []).map(m => m.id));
  if (view.phase.type === 'turn') { ui.picked.clear(); ui.amount = ''; }
  for (const id of ui.picked) if (!mine.has(id)) ui.picked.delete(id);
  ui.draft = null;
}
// أي شاشة جديدة تيجي (من الرد، أو التحديث اللحظي، أو السؤال الدوري) بتعدّي من هنا. القديم والمكرر يتهمل
function applyView(view, gameId) {
  if (!view || gameId !== S.room?.game_id) return false;
  if (S.view?.gameId === gameId && view.seq <= S.view.seq) return false;
  S.view = { ...view, gameId };
  S.viewAt = Math.min(Date.now(), view.at || Date.now());
  keepPicks(S.view);
  return true;
}
async function loadView(gameId) {
  const { data } = await sb.from('game_views').select('view,seq').eq('game_id', gameId).eq('user_id', S.user.id).maybeSingle();
  return applyView(data?.view, gameId);
}
async function applyRoom(room) {
  if (!S.leaving && S.room?.code === room.code && !room.players.some(p => p.id === S.user.id)) {
    leaveRoomLocal(); toast('صاحب الأوضة شالك من الأوضة'); loadGames(); return render();
  }
  // الجيم اتقفل من غير ما يخلص: نرجع للانتظار
  if (room.status === 'lobby' && S.view) { S.view = null; ui.picked.clear(); ui.draft = null; toast('الجيم اتقفل، رجعتوا للأوضة'); }
  const changed = JSON.stringify(room) !== JSON.stringify(S.room);
  const finished = room.status === 'done' && S.room?.status !== 'done';
  S.room = room;
  if (room.players.some(p => !(p.id in S.avatars))) await loadAvatars(room.players.map(p => p.id));
  const moved = room.game_id && S.view?.gameId !== room.game_id ? await loadView(room.game_id) : false;
  if (finished) loadGames();
  if (changed || moved) render();
}
// لو التحديث اللحظي اتأخر أو وقع (بيحصل على الموبايل) بنسأل السيرفر بنفسنا
let syncing = false;
async function sync() {
  if (syncing || S.sending || !S.user || !S.room || document.hidden) return;
  syncing = true;
  try {
    const code = S.room.code, gameId = S.room.game_id;
    // كل شوية بنسأل على الأوضة كمان، لو الجيم اتقفل والتحديث اللحظي ما وصلش
    if (S.room.status === 'playing' && S.view && ++sync.n % 4) {
      const { data } = await sb.from('game_views').select('seq').eq('game_id', gameId).eq('user_id', S.user.id).maybeSingle();
      if (data && data.seq > S.view.seq && !S.sending && (await loadView(gameId))) render();
    } else {
      const { data } = await sb.from('rooms').select('*').eq('code', code).maybeSingle();
      if (data && S.room?.code === code) await applyRoom(data);
    }
  } catch {} finally { syncing = false; }
}
sync.n = 0;
setInterval(sync, 2500);
// زرار "اقفل الجيم" يظهر لوحده لما الجيم يقف
setInterval(() => { if (S.view && !document.hidden && !!stalled() !== render.idle) render(); }, 5000);
setInterval(() => { if (S.room && !document.hidden) warm(); }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.room) { warm(); sync(); } });

// الأوضة بتتقرا من الداتابيز مباشرة، أسرع من إنها تعدّي على الدالة
async function openRoom(code, known) {
  const room = known ?? (await sb.from('rooms').select('*').eq('code', code).maybeSingle()).data;
  if (!room) throw new Error('الأوضة دي مش موجودة');
  S.room = room; S.view = null; S.online = null; S.route = 'home'; S.detail = null; setUrlRoom(room.code);
  await Promise.all([loadAvatars(room.players.map(p => p.id)), room.game_id ? loadView(room.game_id) : null]);
  watchRoom(room.code); preload(); render();
}
async function enterRoom(code) {
  S.err = '';
  const room = await call('joinRoom', { code });
  await openRoom(room.code, room);
}
// صور الكروت تتحمّل مرة واحدة من بدري بدل ما كل كارت يستنى أول ما يظهر
function preload() {
  if (preload.done) return; preload.done = true;
  const animals = ['rooster', 'goose', 'cat', 'dog', 'sheep', 'goat', 'donkey', 'pig', 'cow', 'horse'];
  const files = [...animals, ...animals.map(a => 'ped-' + a), 'rat', 'back-money', ...[0, 10, 20, 50, 100, 200, 500].map(v => 'money-' + v)];
  preload.keep = files.map(f => Object.assign(new Image(), { src: `art/${f}.webp` }));
}
function watchRoom(code) {
  roomChannel && sb.removeChannel(roomChannel);
  const channel = sb.channel('room-' + code, { config: { presence: { key: S.user.id } } });
  roomChannel = channel
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, ({ eventType, new: room }) => {
      if (eventType !== 'DELETE' && S.room?.code === code) applyRoom(room);
    })
    // مين فاتح الأوضة دلوقتي
    .on('presence', { event: 'sync' }, () => {
      if (roomChannel !== channel) return;
      const online = Object.keys(channel.presenceState()).sort();
      if (online.join() !== S.online?.join()) { S.online = online; render(); }
    });
  channel.subscribe(status => { if (status === 'SUBSCRIBED') channel.track({}); });
}
function watchViews() {
  viewChannel && sb.removeChannel(viewChannel);
  viewChannel = sb.channel('views-' + S.user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'game_views', filter: `user_id=eq.${S.user.id}` }, ({ new: row }) => {
      if (applyView(row?.view, row?.game_id)) render();
    }).subscribe();
}
function leaveRoomLocal() {
  roomChannel && sb.removeChannel(roomChannel); roomChannel = null;
  S.room = null; S.view = null; S.online = null; setUrlRoom(null);
}
// خروج حقيقي من أوضة مفيهاش جيم شغال، عشان "جيم تاني" ما يحسبكش وإنت مشيت
async function leaveRoom() {
  const { code, status } = S.room ?? {};
  leaveRoomLocal();
  if (code && status !== 'playing') await call('leaveRoom', { code }).catch(() => {});
}

async function onSession(session) {
  S.user = session?.user ?? null;
  if (!S.user) { leaveRoomLocal(); S.games = S.stats = null; S.live = []; S.route = 'home'; return render(); }
  const { data } = await sb.from('profiles').select('name,avatar').eq('id', S.user.id).maybeSingle();
  S.name = data?.name ?? '';
  if (data) S.avatars[S.user.id] = data.avatar;
  render();
  warm(); watchViews(); loadGames();
  const code = roomFromUrl();
  if (code) { try { await enterRoom(code); } catch (e) { S.err = e.message; setUrlRoom(null); } }
  render();
}

async function refreshRoom() {
  const { data } = await sb.from('rooms').select('*').eq('code', S.room.code).single();
  if (data) await applyRoom(data);
}

// ---------- الضغطات ----------
async function busy(fn, button) {
  if (S.busy) return toast('ثانية واحدة، لسه بيحمّل…');
  S.busy = true; waiting(button, true);
  try { await fn(); } catch (e) { S.err = e.message; toast(e.message); render(); } finally { S.busy = false; waiting(button, false); }
}
// علامة إن الضغطة وصلت
function waiting(button, on) {
  document.body.classList.toggle('loading', on);
  button?.classList.toggle('wait', on);
}
// الحركات البسيطة بتبان على شاشتك فورًا قبل رد السيرفر. لو السيرفر رفض، بنرجع للي كان
function guess(a) {
  const v = structuredClone(S.view), ph = v.phase;
  if (a.type === 'bid' && ph.type === 'auction' && a.amount > ph.bid) {
    Object.assign(ph, { bid: a.amount, bidder: S.user.id, calls: 0 });
    v.log.push({ n: v.log.length + 1, t: 'bid', by: S.user.id, amount: a.amount, mode: ph.mode });
  } else if (a.type === 'call' && ph.type === 'auction' && ph.calls < 2) ph.calls++;
  else return null;
  return v;
}
async function move(action) {
  if (S.sending) return toast('حركتك اللي فاتت لسه بتتبعت…');
  const before = S.view, gameId = before.gameId;
  const shown = guess(action);
  const keep = new Set(ui.picked);
  S.sending = true;
  if (shown) { S.view = shown; render(); }
  document.body.classList.add('loading', 'sending');
  try {
    const res = await call('act', { gameId, action });
    S.sending = false;
    // السيرفر الجديد بيرجّع الشاشة مع الرد، والقديم لأ
    if (res?.view) applyView(res.view, gameId); else await loadView(gameId);
    if (shown && S.view === shown) await loadView(gameId);
  } catch (e) {
    if (S.view === shown) { S.view = before; ui.picked = keep; }
    toast(e.message);
    S.sending = false;
    await loadView(gameId).catch(() => {});
  } finally {
    S.sending = false;
    document.body.classList.remove('loading', 'sending');
    render();
  }
}

app.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'login') return busy(async () => {
    const name = f.name.value.trim(), pass = f.pass.value;
    S.err = '';
    if (!name) throw new Error('اكتب اسمك');
    if (pass.length < 6) throw new Error('كلمة السر لازم 6 حروف أو أرقام على الأقل');
    S.authMode === 'up' ? await signUp(name, pass) : await signIn(name, pass);
  });
  if (f.id === 'join') return busy(async () => {
    const code = f.code.value.trim().toUpperCase();
    if (code.length !== 5) throw new Error('الكود 5 حروف');
    await enterRoom(code);
  });
});

// خانة الحساب تقفل لما تدوس برّه أو Escape
document.addEventListener('click', e => { if (S.picking && !e.target.closest?.('.account') && e.target.isConnected) { S.picking = false; render(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.picking) { S.picking = false; render(); app.querySelector('.account>button')?.focus(); } });

app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.form) return;
  if (b.dataset.avatar) return busy(async () => {
    const avatar = b.dataset.avatar;
    const { error } = await sb.from('profiles').update({ avatar }).eq('id', S.user.id);
    if (error) throw new Error('مقدرتش أحفظ الصورة، جرّب تاني');
    S.avatars[S.user.id] = avatar; S.picking = false; render();
  });
  if ('help' in b.dataset) return openHelp();
  if ('sound' in b.dataset) { toggleSound(); return render(); }
  if ('install' in b.dataset) return install(toast);
  if (b.dataset.resume) return busy(async () => { S.err = ''; await openRoom(b.dataset.resume); }, b);
  if (b.dataset.kick) return busy(async () => { await call('kick', { code: S.room.code, playerId: b.dataset.kick }); await refreshRoom(); }, b);
  if (b.dataset.auth) { S.authMode = b.dataset.auth; S.err = ''; return render(); }
  const go = b.dataset.go;
  if (b.dataset.game) return busy(async () => {
    const { data } = await sb.from('games').select('players,scores,winner_ids,started_at').eq('id', b.dataset.game).single();
    S.detail = data; S.route = 'detail'; render(); scrollTo(0, 0);
  });
  if (go) return busy(async () => {
    S.err = '';
    switch (go) {
      case 'pick': S.picking = !S.picking; break;
      case 'logout': await leaveRoom(); await signOut(); break;
      case 'create': { const { code } = await call('createRoom', { options: DEFAULT_OPTIONS }); await openRoom(code); break; }
      case 'copy': await navigator.clipboard.writeText(shareLink(S.room.code)).then(() => toast('اللينك اتنسخ، ابعته لصحابك'), () => toast(shareLink(S.room.code))); break;
      case 'leave': {
        S.leaving = true;
        try { await call('leaveRoom', { code: S.room.code }); leaveRoomLocal(); loadGames(); } finally { S.leaving = false; }
        break;
      }
      case 'start': case 'again': {
        const away = S.room.players.filter(p => !isOnline(p.id));
        if (away.length && !confirm(`${nameList(away)} مش متصل دلوقتي. تبدأ برضه؟`)) break;
        await call('start', { code: S.room.code }); await refreshRoom(); break;
      }
      case 'end':
        if (!confirm('تقفل الجيم ده؟ مش هيتحسب لحد، وهترجعوا للأوضة.')) break;
        await call('end', { gameId: S.view.gameId }); await refreshRoom(); break;
      case 'home': S.route = 'home'; S.detail = null; await leaveRoom(); loadGames(); break;
    }
    render();
  }, go === 'pick' ? null : b);
  if (!S.view) return;
  const out = tableClick(b, ui, toast);
  if (out === 'ui') return render();
  if (out) { b.classList.add('wait'); move(out); }
});

bindBidInput(app, ui);
bindDrag(app, () => ui.picked, render);
onInstallChange(() => { if (!S.room) render(); });
render();
sb.auth.getSession().then(({ data }) => onSession(data.session));
sb.auth.onAuthStateChange((evt, session) => { if (evt === 'SIGNED_IN' && !S.user || evt === 'SIGNED_OUT') onSession(session); });
