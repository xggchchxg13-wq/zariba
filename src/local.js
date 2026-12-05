// زريبه: نسخة تجريبية على جهاز واحد (كل اللاعبين على نفس الشاشة). اللعب أونلاين هيستخدم نفس المحرك.
import { newGame, reduce, viewFor, DEFAULT_OPTIONS } from './engine.js';
import { tableHTML, tableClick, bindBidInput, bindDrag, closeReveal, splash, esc } from './table.js';
import { callAlert } from './alerts.js';

const KEY = 'zariba.local';
const app = document.getElementById('app');
let state = load();
let me = state ? (localStorage.getItem(KEY + '.me') || state.players[0].id) : null;
let follow = localStorage.getItem(KEY + '.follow') !== '0';
let picked = new Set();
let draft = null; // {target, animal} وإنت بتجهز مقايضة

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save() { localStorage.setItem(KEY, JSON.stringify(state)); localStorage.setItem(KEY + '.me', me); }

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400);
}

function act(action) {
  try {
    state = reduce(state, { ...action, by: me });
    picked.clear(); draft = null;
    if (follow) me = whoActs(state) ?? me;
    save(); render();
  } catch (e) { if (e.name === 'Error' || e.constructor.name === 'RuleError') toast(e.message); else throw e; }
}

// مين عليه الدور دلوقتي
function whoActs(s) {
  const ph = s.phase;
  switch (ph.type) {
    case 'turn': case 'retrade': return s.players[s.turn].id;
    case 'auction': return ph.bidder ? ph.auctioneer : null;
    case 'settle': return ph.auctioneer;
    case 'pay': return ph.buyer;
    case 'rat': return ph.order[ph.pos % ph.order.length];
    case 'trade': return ph.actor || ph.target;
  }
  return null;
}

// ---------- شاشة البداية ----------
function setupHTML() {
  const names = JSON.parse(localStorage.getItem(KEY + '.names') || '["علي","منى","حسن"]');
  return `<section class="setup" aria-labelledby="t">
    <h1 class="logo" id="t"><span class="wordmark">زريبه</span></h1>
    <p>جيم تجريبي على جهاز واحد: اكتبوا أساميكم وكل واحد يلعب دوره.</p>
    <div class="names">${names.map((n, i) => nameRow(n, i)).join('')}</div>
    <div class="row"><button class="btn q" data-do="addName">زوّد لاعب</button><button class="btn q" data-do="dropName">شيل لاعب</button></div>
    <p class="err" id="err"></p>
    <button class="btn" data-do="start">ابدأ الجيم</button>
  </section>`;
}
const nameRow = (n, i) => `<label><span class="face">${i + 1}</span><input value="${esc(n)}" maxlength="14" aria-label="اسم اللاعب ${i + 1}"></label>`;
const opt = (k, label) => `<label class="opt"><input type="checkbox" data-opt="${k}" ${DEFAULT_OPTIONS[k] ? 'checked' : ''}>${label}</label>`;

const bidUi = { picked: new Set(), amount: '' };

// ---------- شاشة اللعب ----------
function gameHTML() {
  const v = viewFor(state, me);
  v.overActions = '<button class="btn" data-do="reset">جيم جديد</button>';
  return tableHTML(v, me, { picked, draft, amount: bidUi.amount }, `<span>بتلعب كـ</span>${v.players.map(p => `<button class="chip" data-seat="${p.id}" aria-pressed="${p.id === me}">${esc(p.name)}</button>`).join('')}
    <button class="chip" data-do="follow" aria-pressed="${follow}">اتنقل للي عليه الدور</button>
    <button class="chip" data-do="reset">جيم جديد</button>`);
}

function render() {
  app.innerHTML = state ? gameHTML() : setupHTML();
  if (callAlert(state && 'local', state)) app.querySelector('.now')?.classList.add('ding');
  const pr = app.querySelector('.price');
  if (pr && pr.textContent !== render.lastPrice) { pr.classList.add('pop'); render.lastPrice = pr.textContent; }
}

// ---------- الضغطات ----------
bindBidInput(app, bidUi);
bindDrag(app, () => picked, render);
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.money) { picked.has(d.money) ? picked.delete(d.money) : picked.add(d.money); return render(); }
  if (d.do === 'closeReveal') { closeReveal(); return render(); }
  if (['openTrade', 'closeTrade', 'locked'].includes(d.do)) { tableClick(b, { picked }, toast); return render(); }
  if (d.seat) { me = d.seat; picked.clear(); draft = null; save(); return render(); }
  if (d.pair) { const [target, animal] = d.pair.split('|'); draft = draft?.target === target && draft?.animal === animal ? null : { target, animal }; return render(); }
  if (d.bid) return act({ type: 'bid', amount: +d.bid });
  if (d.do === 'bidTyped') { const out = tableClick(b, bidUi, toast); return out === 'ui' ? undefined : act(out); }
  if (d.settle) return act({ type: 'settle', buyBack: d.settle === '1' });
  const ids = [...picked];
  switch (d.do) {
    case 'addName': case 'dropName': {
      const names = [...app.querySelectorAll('.names input')].map(i => i.value);
      if (d.do === 'addName' && names.length < 6) names.push('');
      if (d.do === 'dropName' && names.length > 3) names.pop();
      localStorage.setItem(KEY + '.names', JSON.stringify(names));
      return render();
    }
    case 'start': {
      const names = [...app.querySelectorAll('.names input')].map(i => i.value.trim());
      if (names.some(n => !n)) return (document.getElementById('err').textContent = 'اكتب اسم كل لاعب');
      if (new Set(names).size !== names.length) return (document.getElementById('err').textContent = 'كل لاعب لازم اسمه مختلف');
      localStorage.setItem(KEY + '.names', JSON.stringify(names));
      const options = DEFAULT_OPTIONS;
      state = newGame({ players: names.map((name, i) => ({ id: 'p' + i, name })), options });
      me = state.players[0].id; save(); render(); return splash();
    }
    case 'follow': follow = !follow; localStorage.setItem(KEY + '.follow', follow ? '1' : '0'); if (follow) me = whoActs(state) ?? me; return render();
    case 'reset': if (state.phase.type === 'over' || confirm('تبدأ جيم جديد؟ الجيم ده هيضيع.')) { state = null; localStorage.removeItem(KEY); render(); } return;
    case 'reveal': return act({ type: 'reveal' });
    case 'call': return act({ type: 'call' });
    case 'pay': return act({ type: 'pay', money: ids });
    case 'cannot': return act({ type: 'pay', cannot: true });
    case 'ratPass': if (ids.length !== 1) return toast('اختار ورقة واحدة بس'); return act({ type: 'ratPass', money: ids[0] });
    case 'ratTake': return act({ type: 'ratTake' });
    case 'trade': if (!ids.length && !d.empty) return toast('اختار ورقة واحدة على الأقل'); return act({ type: 'trade', ...draft, money: ids });
    case 'accept': return act({ type: 'tradeAccept' });
    case 'counter': if (!ids.length) return toast('اختار الورق من تحت الأول'); return act({ type: 'tradeCounter', money: ids });
    case 'show': return act({ type: 'tradeShow' });
    case 'cancelTrade': return act({ type: 'tradeCancel' });
  }
});

render();
