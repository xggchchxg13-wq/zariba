// زريبه أونلاين: الدخول، الأوض، الترابيزة، والسجل.
import { sb, signIn, signUp, signOut, call } from './net.js';
import { tableHTML, tableClick, logText, esc } from './table.js';
import { NAME, DEFAULT_OPTIONS } from './engine.js';

const app = document.getElementById('app');
const ui = { picked: new Set(), draft: null };
const S = { user: null, name: '', route: 'home', authMode: 'in', room: null, view: null, games: null, detail: null, busy: false, err: '', avatars: {}, picking: false };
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
  return a ? `<span class="face pic"><img src="art/${a}.webp" alt=""></span>` : `<span class="face">${esc(name[0])}</span>`;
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
    <h1 class="logo" id="t">زريبه</h1>
    <p>${roomFromUrl() ? `صحابك مستنيينك في أوضة ${esc(roomFromUrl())}. ادخل الأول.` : 'مزاد ومقايضة وبلف مع صحابك.'}</p>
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
  </form>`;
}

function stats(games) {
  const done = games.filter(g => g.ended_at);
  const wins = done.filter(g => g.winner_ids?.includes(S.user.id)).length;
  return { played: done.length, wins, rate: done.length ? Math.round((wins / done.length) * 100) : 0 };
}

function homeHTML() {
  const g = S.games;
  const st = g ? stats(g) : null;
  return `<header class="top"><span class="mark">زريبه</span><div class="seats"><button class="me-btn" data-go="pick" aria-expanded="${S.picking}" aria-label="غيّر صورتك">${faceHTML(S.user.id, S.name)}<span>أهلًا يا ${esc(S.name)}</span></button><button class="chip" data-go="logout">خروج</button></div></header>
  ${S.picking ? `<section class="setup picker" aria-label="اختار صورتك"><h2 class="logo small">اختار صورتك</h2>
    <div class="avatars">${AVATARS.map(a => `<button data-avatar="${a}" aria-pressed="${S.avatars[S.user.id] === a}" aria-label="${AVATAR_NAME[a]}"><img src="art/${a}.webp" alt=""><span>${AVATAR_NAME[a]}</span></button>`).join('')}</div></section>` : ''}
  <main class="home">
    <section class="setup">
      <h2 class="logo small">العب</h2>
      <button class="btn" data-go="create">اعمل أوضة جديدة</button>
      <form class="row" id="join"><input name="code" class="code-in" maxlength="5" placeholder="كود الأوضة" aria-label="كود الأوضة" autocapitalize="characters"><button class="btn g">ادخل</button></form>
      <p class="err" role="alert">${esc(S.err)}</p>
    </section>
    <section class="setup">
      <h2 class="logo small">سجلك</h2>
      ${!g ? '<p>بيحمّل…</p>' : `
      <div class="stats"><div><b>${st.played}</b><span>جيم</span></div><div><b>${st.wins}</b><span>مكسب</span></div><div><b>${st.rate}%</b><span>نسبة المكسب</span></div></div>
      ${g.length ? `<ol class="games">${g.map(x => `<li><button data-game="${x.id}"><span>${x.players.map(p => esc(p.name)).join('، ')}</span><small>${new Date(x.ended_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}${x.winner_ids.includes(S.user.id) ? '، كسبت' : ''}</small></button></li>`).join('')}</ol>` : '<p>لسه ما لعبتش. اعمل أوضة وابعت الكود لصحابك.</p>'}`}
    </section>
  </main>`;
}

function lobbyHTML() {
  const r = S.room, host = r.host === S.user.id;
  return `<header class="top"><span class="mark">زريبه</span><div class="seats"><button class="chip" data-go="leave">اخرج من الأوضة</button></div></header>
  <main class="home"><section class="setup">
    <p>كود الأوضة</p>
    <div class="code">${esc(r.code)}</div>
    <button class="btn q" data-go="copy">انسخ لينك الدعوة</button>
    <ol class="lobby">${r.players.map(p => `<li>${faceHTML(p.id, p.name)}${esc(p.name)}${p.id === r.host ? '<small>صاحب الأوضة</small>' : ''}</li>`).join('')}</ol>
    <p>${r.players.length} من 6 لاعبين${r.players.length < 3 ? '، محتاجين 3 على الأقل' : ''}</p>
    ${host ? `<button class="btn" data-go="start">ابدأ الجيم</button>` : '<p>مستنيين صاحب الأوضة يبدأ.</p>'}
    <p class="err" role="alert">${esc(S.err)}</p>
  </section></main>`;
}

function gameHTML() {
  const r = S.room, v = S.view;
  v.overActions = `<div class="row">${r.host === S.user.id ? '<button class="btn" data-go="again">جيم تاني بنفس الناس</button>' : '<p>صاحب الأوضة يقدر يبدأ جيم تاني.</p>'}<button class="btn q" data-go="home">الرئيسية</button></div>`;
  ui.face = faceHTML;
  return tableHTML(v, S.user.id, ui, `<span>أوضة ${esc(r.code)}</span><button class="chip" data-go="home">الرئيسية</button>`);
}

function detailHTML() {
  const g = S.detail;
  const nameOf = id => esc(g.players.find(p => p.id === id)?.name ?? '');
  const sorted = g.scores.slice().sort((a, b) => b.total - a.total);
  return `<header class="top"><span class="mark">زريبه</span><div class="seats"><button class="chip" data-go="home">رجوع</button></div></header>
  <main class="home"><section class="setup">
    <h2 class="logo small">${g.winner_ids.map(nameOf).join(' و ')} كسب</h2>
    <p>${new Date(g.started_at).toLocaleString('ar-EG')}</p>
    <ol class="scores">${sorted.map(s => `<li class="${g.winner_ids.includes(s.id) ? 'win' : ''}"><span>${nameOf(s.id)}<br><small>${s.sets.map(a => NAME[a]).join('، ') || 'مفيش طقم كامل'}${s.ratPenalty ? `، الفيران شالت ${NAME[s.ratPenalty]}` : ''}</small></span><b>${s.total}</b></li>`).join('')}</ol>
  </section>
  <section class="setup"><h2 class="logo small">كل الحركات</h2>
    <ol class="fulllog">${g.state.log.map(e => `<li>${logText(e, nameOf)}${detailNumbers(e)}</li>`).join('')}</ol>
  </section></main>`;
}
// بعد الجيم كل الأسرار تتكشف
function detailNumbers(e) {
  if (e.t === 'tradeReveal') return ` <small>(${e.a} ضد ${e.b})</small>`;
  if (e.t === 'tradeAccept') return ` <small>(العرض كان ${e.amount})</small>`;
  if (e.t === 'sold' && e.paid) return ` <small>(دفع ${e.paid.join(' + ')})</small>`;
  if (e.t === 'ratTake') return ` <small>(${e.pot})</small>`;
  return '';
}

function render() {
  const keepFocus = document.activeElement?.name;
  if (!S.user) app.innerHTML = loginHTML();
  else if (S.route === 'detail' && S.detail) app.innerHTML = detailHTML();
  else if (S.room && S.room.status === 'lobby') app.innerHTML = lobbyHTML();
  else if (S.room && S.view) app.innerHTML = gameHTML();
  else app.innerHTML = homeHTML();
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
  const { data } = await sb.from('games').select('id,players,started_at,ended_at,winner_ids').not('ended_at', 'is', null).order('ended_at', { ascending: false }).limit(50);
  S.games = data || []; render();
}
async function loadView(gameId) {
  const { data } = await sb.from('game_views').select('view,seq').eq('game_id', gameId).eq('user_id', S.user.id).maybeSingle();
  if (data && (!S.view || data.seq >= S.view.seq || S.view.gameId !== gameId)) { S.view = { ...data.view, gameId }; ui.picked.clear(); ui.draft = null; }
}
async function enterRoom(code) {
  S.err = '';
  const room = await call('joinRoom', { code });
  S.room = room; S.view = null; setUrlRoom(room.code);
  await loadAvatars(room.players.map(p => p.id));
  if (room.game_id) await loadView(room.game_id);
  watchRoom(room.code); render();
}
function watchRoom(code) {
  roomChannel && sb.removeChannel(roomChannel);
  roomChannel = sb.channel('room-' + code)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, async ({ eventType, new: room }) => {
      if (eventType === 'DELETE') return;
      const newGame = room.game_id && room.game_id !== S.room?.game_id;
      S.room = room;
      if (room.players.some(p => !(p.id in S.avatars))) await loadAvatars(room.players.map(p => p.id));
      if (newGame || (room.game_id && !S.view)) await loadView(room.game_id);
      if (room.status === 'done') loadGames();
      render();
    }).subscribe();
}
function watchViews() {
  viewChannel && sb.removeChannel(viewChannel);
  viewChannel = sb.channel('views-' + S.user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'game_views', filter: `user_id=eq.${S.user.id}` }, ({ new: row }) => {
      if (!row?.view || row.game_id !== S.room?.game_id) return;
      if (S.view && S.view.gameId === row.game_id && row.seq <= S.view.seq) return;
      S.view = { ...row.view, gameId: row.game_id }; ui.picked.clear(); ui.draft = null; render();
    }).subscribe();
}
function leaveRoomLocal() {
  roomChannel && sb.removeChannel(roomChannel); roomChannel = null;
  S.room = null; S.view = null; setUrlRoom(null);
}

async function onSession(session) {
  S.user = session?.user ?? null;
  if (!S.user) { S.room = null; S.view = null; return render(); }
  const { data } = await sb.from('profiles').select('name').eq('id', S.user.id).maybeSingle();
  S.name = data?.name ?? '';
  await loadAvatars([S.user.id]);
  watchViews(); loadGames();
  const code = roomFromUrl();
  if (code) { try { await enterRoom(code); } catch (e) { S.err = e.message; setUrlRoom(null); } }
  render();
}

// ---------- الضغطات ----------
async function busy(fn) {
  if (S.busy) return; S.busy = true;
  try { await fn(); } catch (e) { S.err = e.message; toast(e.message); render(); } finally { S.busy = false; }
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

app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.form) return;
  if (b.dataset.avatar) return busy(async () => {
    const avatar = b.dataset.avatar;
    const { error } = await sb.from('profiles').update({ avatar }).eq('id', S.user.id);
    if (error) throw new Error('مقدرتش أحفظ الصورة، جرّب تاني');
    S.avatars[S.user.id] = avatar; S.picking = false; render();
  });
  if (b.dataset.auth) { S.authMode = b.dataset.auth; S.err = ''; return render(); }
  const go = b.dataset.go;
  if (b.dataset.game) return busy(async () => {
    const { data } = await sb.from('games').select('*').eq('id', b.dataset.game).single();
    S.detail = data; S.route = 'detail'; render(); scrollTo(0, 0);
  });
  if (go) return busy(async () => {
    S.err = '';
    switch (go) {
      case 'pick': S.picking = !S.picking; break;
      case 'logout': leaveRoomLocal(); await signOut(); break;
      case 'create': { const { code } = await call('createRoom', { options: DEFAULT_OPTIONS }); await enterRoom(code); break; }
      case 'copy': await navigator.clipboard.writeText(shareLink(S.room.code)).then(() => toast('اللينك اتنسخ، ابعته لصحابك'), () => toast(shareLink(S.room.code))); break;
      case 'leave': await call('leaveRoom', { code: S.room.code }); leaveRoomLocal(); break;
      case 'start': case 'again': await call('start', { code: S.room.code }); break;
      case 'home': S.route = 'home'; S.detail = null; if (S.room?.status !== 'playing') leaveRoomLocal(); else { leaveRoomLocal(); } loadGames(); break;
    }
    render();
  });
  if (!S.view) return;
  const out = tableClick(b, ui, toast);
  if (out === 'ui') return render();
  if (out) busy(async () => { await call('act', { gameId: S.view.gameId, action: out }); await loadView(S.view.gameId); render(); });
});

render();
sb.auth.getSession().then(({ data }) => onSession(data.session));
sb.auth.onAuthStateChange((evt, session) => { if (evt === 'SIGNED_IN' && !S.user || evt === 'SIGNED_OUT') onSession(session); });
