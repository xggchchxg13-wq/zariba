// زريبه: نسخة تجريبية على جهاز واحد (كل اللاعبين على نفس الشاشة). اللعب أونلاين هيستخدم نفس المحرك.
import { newGame, reduce, viewFor, tradeablePairs, NAME, VALUE, ANIMALS, DEFAULT_OPTIONS } from './engine.js';

const KEY = 'zariba.local';
const app = document.getElementById('app');
let state = load();
let me = state ? (localStorage.getItem(KEY + '.me') || state.players[0].id) : null;
let follow = localStorage.getItem(KEY + '.follow') !== '0';
let picked = new Set();
let draft = null; // {target, animal} وإنت بتجهز مقايضة

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save() { localStorage.setItem(KEY, JSON.stringify(state)); localStorage.setItem(KEY + '.me', me); }
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nameOf = id => esc(state.players.find(p => p.id === id)?.name ?? '');
const sum = a => a.reduce((t, m) => t + m.v, 0);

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
    case 'trade': return ph.target;
  }
  return null;
}

// ---------- عناصر ----------
const art = c => c.kind === 'pedigree' ? `art/ped-${c.animal}.webp` : `art/${c.animal}.webp`;
function cardHTML(c, cls = '') {
  const v = c.kind === 'rat' ? '' : `<b>${VALUE[c.animal]}</b>`;
  const medal = c.kind === 'pedigree' ? '<img class="medal" src="art/medal.svg" alt="">' : '';
  const label = c.kind === 'pedigree' ? `سلالة ${NAME[c.animal]}` : NAME[c.animal];
  return `<div class="card ${cls}" role="img" aria-label="${label}"><img src="${art(c)}" alt="">${v}${medal}</div>`;
}
const moneyHTML = (m, pressed) =>
  `<button class="card note" data-money="${m.id}" aria-pressed="${pressed}" aria-label="فلوس ${m.v}"><img src="art/money-${m.v}.webp" alt=""><b>${m.v}</b></button>`;

function herdHTML(p) {
  const groups = {};
  for (const c of p.herd) { const k = c.kind === 'pedigree' ? 'p-' + c.animal : c.animal; (groups[k] ||= { c, n: 0 }).n++; }
  return Object.values(groups).sort((a, b) => (VALUE[a.c.animal] || 0) - (VALUE[b.c.animal] || 0)).map(({ c, n }) =>
    `<span class="stack ${c.kind === 'animal' && n === 4 ? 'full' : ''}" title="${c.kind === 'pedigree' ? 'سلالة ' : ''}${NAME[c.animal]}"><img src="${art(c)}" alt="${NAME[c.animal]}">${n > 1 ? `<i>×${n}</i>` : ''}</span>`).join('');
}

// ---------- شاشة البداية ----------
function setupHTML() {
  const names = JSON.parse(localStorage.getItem(KEY + '.names') || '["علي","منى","حسن"]');
  return `<section class="setup" aria-labelledby="t">
    <h1 class="logo" id="t">زريبه</h1>
    <p>جيم تجريبي على جهاز واحد: اكتبوا أساميكم وكل واحد يلعب دوره.</p>
    <div class="names">${names.map((n, i) => nameRow(n, i)).join('')}</div>
    <div class="row"><button class="btn q" data-do="addName">زوّد لاعب</button><button class="btn q" data-do="dropName">شيل لاعب</button></div>
    <div class="opts">
      ${opt('rats', 'الفيران')}${opt('pedigree', 'كروت السلالة')}${opt('moneyScores', 'الفلوس بنقط')}
    </div>
    <p class="err" id="err"></p>
    <button class="btn" data-do="start">ابدأ الجيم</button>
  </section>`;
}
const nameRow = (n, i) => `<label><span class="face">${i + 1}</span><input value="${esc(n)}" maxlength="14" aria-label="اسم اللاعب ${i + 1}"></label>`;
const opt = (k, label) => `<label class="opt"><input type="checkbox" data-opt="${k}" ${DEFAULT_OPTIONS[k] ? 'checked' : ''}>${label}</label>`;

// ---------- شاشة اللعب ----------
function gameHTML() {
  const v = viewFor(state, me);
  const mine = v.players.find(p => p.id === me);
  const turnId = v.players[v.turn].id;
  return `
  <header class="top">
    <span class="mark">زريبه</span>
    <span class="deck"><span class="miniback" aria-hidden="true"></span>فاضل ${v.deckCount} كارت</span>
    <div class="seats"><span>بتلعب كـ</span>${v.players.map(p => `<button class="chip" data-seat="${p.id}" aria-pressed="${p.id === me}">${esc(p.name)}</button>`).join('')}
      <button class="chip" data-do="follow" aria-pressed="${follow}">اتنقل للي عليه الدور</button>
      <button class="chip" data-do="reset">جيم جديد</button></div>
  </header>
  <main class="table">
    <ul class="pens">${v.players.map(p => `
      <li class="pen ${p.id === turnId ? 'turn' : ''} ${p.id === me ? 'me' : ''}">
        <div class="who"><span class="face">${esc(p.name[0])}</span><span><b>${esc(p.name)}</b><small>${p.moneyCount} ورقة فلوس${p.id === turnId ? '، دوره' : ''}</small></span></div>
        <div class="herd" aria-label="زريبة ${esc(p.name)}">${herdHTML(p)}</div>
      </li>`).join('')}</ul>
    <section class="stall" aria-label="الترابيزة">${stallHTML(v)}</section>
    <aside class="log"><h3>اللي حصل</h3><ol>${state.log.slice(-40).reverse().map(e => `<li>${logLine(e)}</li>`).join('')}</ol></aside>
  </main>
  ${v.phase.type === 'over' ? '' : `<footer class="dock"><div class="dockin">
    <div class="hand" aria-label="فلوسك">${mine.money.slice().sort((a, b) => a.v - b.v).map(m => moneyHTML(m, picked.has(m.id))).join('') || '<span class="purse">مفيش فلوس</span>'}</div>
    <div class="purse">معاك ${sum(mine.money)}<small>${picked.size ? `مختار ${picked.size} ورقة بـ ${sum(mine.money.filter(m => picked.has(m.id)))}` : 'دوس على الورق عشان تختاره'}</small></div>
  </div></footer>`}`;
}

function stallHTML(v) {
  const ph = v.phase, cur = v.players[v.turn];
  const box = (card, panel) => `<div class="awning"></div><div class="counter ${card ? '' : 'solo'}">${card || ''}<div class="panel">${panel}</div></div>`;

  if (ph.type === 'over') {
    const sorted = ph.scores.slice().sort((a, b) => b.total - a.total);
    return box('', `<h2>${state.winnerIds.map(nameOf).join(' و ')} كسب${state.winnerIds.length > 1 ? 'وا' : ''}</h2>
      <ol class="scores">${sorted.map(s => `<li class="${state.winnerIds.includes(s.id) ? 'win' : ''}"><span>${nameOf(s.id)}<br><small>${s.sets.map(a => NAME[a]).join('، ') || 'مفيش طقم كامل'}${s.ratPenalty ? `، الفيران شالت ${NAME[s.ratPenalty]}` : ''}</small></span><b>${s.total}</b></li>`).join('')}</ol>
      <button class="btn" data-do="reset">جيم جديد</button>`);
  }

  if (ph.type === 'turn' || ph.type === 'retrade') {
    const mineTurn = cur.id === me;
    if (!mineTurn) return box(`<div class="card back" role="img" aria-label="ضهر الكارت"><div class="cardback"><span class="wordmark">زريبه</span></div></div>`, `<h2>دور ${esc(cur.name)}</h2><p>مستنيين يقلب كارت أو يقايض.</p>`);
    const pairs = tradeablePairs(state, me).filter(x => ph.type === 'turn' || (x.target === ph.target && x.animal === ph.animal));
    const tradeUI = pairs.length ? `<div class="pick" aria-label="قايض على">${pairs.map(x => {
      const on = draft && draft.target === x.target && draft.animal === x.animal;
      return `<button data-pair="${x.target}|${x.animal}" aria-pressed="${!!on}"><img src="${x.animal === 'rat' ? 'art/rat.webp' : `art/${x.animal}.webp`}" alt="">${NAME[x.animal]} مع ${nameOf(x.target)}</button>`;
    }).join('')}</div>
      ${draft ? `<p>اختار ورق فلوس من تحت كعرض سري، وبعدين:</p><button class="btn g" data-do="trade">ابعت العرض (${picked.size} ورقة)</button>` : ''}` : '<p>مفيش حاجة تقايض عليها دلوقتي.</p>';
    if (ph.type === 'retrade') return box('', `<h2>تعادل!</h2><p>اتعادلتوا، عيد العرض مرة كمان. لو اتعادلتوا تاني الحيوان ليك ببلاش.</p>${tradeUI}`);
    return box(`<div class="card back" role="img" aria-label="ضهر الكارت"><div class="cardback"><span class="wordmark">زريبه</span></div></div>`, `<h2>دورك يا ${esc(cur.name)}</h2>
      ${v.deckCount ? '<button class="btn" data-do="reveal">اقلب كارت للمزاد</button><p>أو قايض:</p>' : '<p>الكوتشينة خلصت، قايض بس.</p>'}${tradeUI}`);
  }

  if (ph.type === 'auction') {
    const count = ph.mode === 'count';
    const amIAuctioneer = ph.auctioneer === me;
    const unit = count ? ' ورقة' : '';
    const callNames = ['ألا أونا', 'ألا دوي', 'اتباعت'];
    const controls = amIAuctioneer
      ? `<button class="btn r" data-do="call">${ph.bidder ? callNames[ph.calls] : callNames[ph.calls] + (ph.calls === 2 ? ' (ليك ببلاش)' : '')}</button>`
      : (ph.banned || []).includes(me) ? '<p>فلوسك ما كفتش، استنى المزاد الجاي.</p>'
      : `<div class="row">${(count ? [1, 2] : [10, 50, 100]).map(d => `<button class="btn g" data-bid="${ph.bid + d}">${count ? `${ph.bid + d} ورقة` : `زوّد ${d}`}</button>`).join('')}</div>`;
    return box(cardHTML(ph.card, 'stage'), `
      <h2>${count ? 'مزاد سلالة: بعدد الورق' : `مزاد ${NAME[ph.card.animal]}`}</h2>
      <b>${ph.bidder ? `${nameOf(ph.bidder)} مزوّد` : `مدير المزاد: ${nameOf(ph.auctioneer)}`}</b>
      <div class="price">${ph.bid}${unit}</div>
      <div class="calls">${callNames.map((c, i) => `<span class="${i < ph.calls ? 'on' : ''}">${c}</span>`).join('')}</div>
      ${controls}`);
  }

  if (ph.type === 'settle') {
    const unit = ph.mode === 'count' ? ' ورقة' : '';
    return box(cardHTML(ph.card, 'stage'), ph.auctioneer === me
      ? `<h2>اتباعت لـ${nameOf(ph.bidder)} بـ${ph.bid}${unit}</h2><p>تبيع وتاخد الفلوس، ولا تدفع إنت نفس السعر وتاخده؟</p>
         <div class="row"><button class="btn" data-settle="0">بيع</button><button class="btn g" data-settle="1">هاخده أنا بـ${ph.bid}${unit}</button></div>`
      : `<h2>${nameOf(ph.auctioneer)} بيقرر</h2><p>هيبيع لـ${nameOf(ph.bidder)} ولا هياخده بنفس السعر.</p>`);
  }

  if (ph.type === 'pay') {
    const count = ph.mode === 'count';
    return box(cardHTML(ph.card, 'stage'), ph.buyer === me
      ? `<h2>ادفع ${ph.bid}${count ? ' ورقة' : ''} لـ${nameOf(ph.seller)}</h2><p>${count ? 'أي ورق، حتى الأصفار.' : 'مفيش فكة.'} اختار من تحت.</p>
         <div class="row"><button class="btn" data-do="pay">ادفع</button><button class="btn q" data-do="cannot">مش معايا</button></div>`
      : `<h2>${nameOf(ph.buyer)} بيدفع</h2><p>${ph.bid}${count ? ' ورقة' : ''} لـ${nameOf(ph.seller)}.</p>`);
  }

  if (ph.type === 'rat') {
    const who = ph.order[ph.pos % ph.order.length];
    return box(cardHTML(ph.card, 'stage'), `<h2>الفار طلع!</h2><p>جنبه ${ph.potCount} ورقة فلوس مقلوبة.</p>${who === me
      ? `<p>حط ورقة وعدّيه، ولا خده بالفلوس اللي جنبه.</p><div class="row"><button class="btn g" data-do="ratPass">حط الورقة وعدّي</button><button class="btn r" data-do="ratTake">خد الفار والفلوس</button></div>`
      : `<b>الدور على ${nameOf(who)}</b>`}`);
  }

  if (ph.type === 'trade') {
    const n = ph.n > 1 ? `${ph.n} ` : '';
    const isRat = ph.animal === 'rat';
    const sample = { kind: isRat ? 'rat' : 'animal', animal: ph.animal };
    return box(cardHTML(sample, 'stage'), ph.target === me
      ? `<h2>${nameOf(ph.from)} ${isRat ? 'عايز يدّيك' : 'عايز منك'} ${n}${NAME[ph.animal]}</h2><p>حط ${ph.offerCount} ورقة مقلوبة. تقبل وتاخدهم، ولا تحط عرض من عندك والأعلى يكسب؟</p>
         <div class="row"><button class="btn" data-do="accept">اقبل</button><button class="btn g" data-do="counter">اتحدى بـ ${picked.size} ورقة</button></div>`
      : ph.from === me ? `<h2>عرضك اتبعت</h2><p>${sum(ph.offer)} في ${ph.offerCount} ورقة. مستني ${nameOf(ph.target)}.</p>`
      : `<h2>مقايضة على ${NAME[ph.animal]}</h2><p>${nameOf(ph.from)} ضد ${nameOf(ph.target)}.</p>`);
  }
  return box('', '');
}

function logLine(e) {
  const n = nameOf;
  switch (e.t) {
    case 'reveal': return `${n(e.by)} قلب ${e.card.kind === 'pedigree' ? 'سلالة ' : ''}${NAME[e.card.animal]}`;
    case 'donkey': return `الحمار جاب ${e.pay} لكل واحد`;
    case 'bid': return `${n(e.by)} زوّد لـ${e.amount}${e.mode === 'count' ? ' ورقة' : ''}`;
    case 'free': return `${n(e.to)} خد ${NAME[e.card.animal]} ببلاش`;
    case 'sold': return `${n(e.to)} خد ${NAME[e.card.animal]} بـ${e.price}${e.mode === 'count' ? ' ورقة' : ''}${e.buyBack ? ' (اشتراه مدير المزاد)' : ''}`;
    case 'bust': return `${n(e.by)} ما معهوش! فلوسه: ${e.money.join('، ') || 'ولا حاجة'}`;
    case 'ratPass': return `${n(e.by)} حط ورقة وعدّى الفار`;
    case 'ratTake': return `${n(e.by)} خد الفار ومعاه ${e.count} ورقة`;
    case 'tradeOffer': return `${n(e.by)} قايض ${n(e.target)} على ${NAME[e.animal]} بـ${e.cards} ورقة`;
    case 'tradeAccept': return `${n(e.by)} قبل العرض`;
    case 'tradeReveal': return `${n(e.from)} و${n(e.target)} اتحدوا على ${NAME[e.animal]}`;
    case 'tradeDone': return `${n(e.winner)} كسب المقايضة`;
    case 'end': return 'الجيم خلص';
  }
  return '';
}

function render() {
  app.innerHTML = state ? gameHTML() : setupHTML();
  const pr = app.querySelector('.price');
  if (pr && pr.textContent !== render.lastPrice) { pr.classList.add('pop'); render.lastPrice = pr.textContent; }
}

// ---------- الضغطات ----------
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.money) { picked.has(d.money) ? picked.delete(d.money) : picked.add(d.money); return render(); }
  if (d.seat) { me = d.seat; picked.clear(); draft = null; save(); return render(); }
  if (d.pair) { const [target, animal] = d.pair.split('|'); draft = draft?.target === target && draft?.animal === animal ? null : { target, animal }; return render(); }
  if (d.bid) return act({ type: 'bid', amount: +d.bid });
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
      const options = Object.fromEntries([...app.querySelectorAll('[data-opt]')].map(i => [i.dataset.opt, i.checked]));
      state = newGame({ players: names.map((name, i) => ({ id: 'p' + i, name })), options, seed: Date.now() });
      me = state.players[0].id; save(); return render();
    }
    case 'follow': follow = !follow; localStorage.setItem(KEY + '.follow', follow ? '1' : '0'); if (follow) me = whoActs(state) ?? me; return render();
    case 'reset': if (state.phase.type === 'over' || confirm('تبدأ جيم جديد؟ الجيم ده هيضيع.')) { state = null; localStorage.removeItem(KEY); render(); } return;
    case 'reveal': return act({ type: 'reveal' });
    case 'call': return act({ type: 'call' });
    case 'pay': return act({ type: 'pay', money: ids });
    case 'cannot': return act({ type: 'pay', cannot: true });
    case 'ratPass': if (ids.length !== 1) return toast('اختار ورقة واحدة بس'); return act({ type: 'ratPass', money: ids[0] });
    case 'ratTake': return act({ type: 'ratTake' });
    case 'trade': if (!ids.length) return toast('اختار ورقة واحدة على الأقل'); return act({ type: 'trade', ...draft, money: ids });
    case 'accept': return act({ type: 'tradeAccept' });
    case 'counter': if (!ids.length) return toast('اختار ورق التحدي من تحت'); return act({ type: 'tradeCounter', money: ids });
  }
});

render();
