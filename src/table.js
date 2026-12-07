// ترابيزة اللعب: بترسم اللي اللاعب يشوفه (view) من غير ما تعرف الجيم محلي ولا أونلاين.
import { tradeablePairs, NAME, VALUE } from './engine.js';
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sum = a => a.reduce((t, m) => t + m.v, 0);

// ---------- عناصر ----------
const art = c => c.kind === 'pedigree' ? `art/ped-${c.animal}.webp` : `art/${c.animal}.webp`;
export function cardHTML(c, cls = '') {
  const v = c.kind === 'animal' ? `<b>${VALUE[c.animal]}</b>` : '';
  const medal = c.kind === 'pedigree' ? '<img class="medal" src="art/medal.svg" alt="">' : '';
  const label = c.kind === 'pedigree' ? `سلالة ${NAME[c.animal]}` : NAME[c.animal];
  return `<div class="card ${cls}" role="img" aria-label="${label}"><img src="${art(c)}" alt="">${v}${medal}</div>`;
}
const moneyHTML = (m, pressed) =>
  `<button class="card note" data-money="${m.id}" aria-pressed="${pressed}" aria-label="فلوس ${m.v}"><img src="art/money-${m.v}.webp" alt=""><b>${m.v}</b></button>`;

function herdHTML(p) {
  const groups = {};
  for (const c of p.herd) { const k = c.kind === 'pedigree' ? 'p-' + c.animal : c.animal; (groups[k] ||= { c, n: 0 }).n++; }
  const list = Object.values(groups).sort((a, b) => (VALUE[b.c.animal] || 0) - (VALUE[a.c.animal] || 0));
  if (!list.length) return '<span class="empty">الزريبة فاضية</span>';
  return list.map(({ c, n }) => {
    const ped = c.kind === 'pedigree';
    const label = `${ped ? 'سلالة ' : ''}${NAME[c.animal]}${n > 1 ? `، ${n}` : ''}`;
    const corner = ped ? '<img class="seal" src="art/medal.svg" alt="">' : VALUE[c.animal] ? `<b aria-hidden="true">${VALUE[c.animal]}</b>` : '';
    const pile = Array.from({ length: n }, (_, i) => `<img src="${art(c)}" alt="${i === n - 1 ? label : ''}" style="--i:${n - 1 - i}">`).join('');
    return `<span class="stack ${ped ? 'ped' : ''} ${!ped && n === 4 ? 'full' : ''}" title="${label}">${pile}${corner}${n > 1 ? `<i aria-hidden="true">×${n}</i>` : ''}</span>`;
  }).join('');
}
const faceOf = (ui, p) => ui.face ? ui.face(p.id, p.name) : `<span class="face">${esc(p.name[0])}</span>`;
// مين اللي مطلوب منه يتحرك دلوقتي
export function actorOf(v) {
  const ph = v.phase;
  if (ph.type === 'over') return null;
  if (ph.type === 'rat') return ph.order[ph.pos % ph.order.length];
  if (ph.type === 'pay') return ph.buyer;
  if (ph.type === 'trade') return ph.actor || ph.target;
  return v.players[v.turn].id;
}
function penHTML(p, v, me, ui, seat) {
  const turn = p.id === actorOf(v);
  const lead = v.phase.bidder === p.id;
  const away = ui.online?.(p.id) === false;
  const status = away ? 'مش متصل' : lead ? 'أعلى مزايد' : `${p.herd.length} حيوان`;
  return `<li class="pen ${turn ? 'turn' : ''} ${lead ? 'lead' : ''} ${p.id === me ? 'me' : ''} ${away ? 'away' : ''}" style="--c:var(--seat${seat + 1})" ${turn ? 'aria-current="true"' : ''}>
    ${turn ? `<span class="flag">${p.id === me ? 'دورك' : 'الدور عليه'}</span>` : ''}
    <div class="who">${faceOf(ui, p)}<span><b>${esc(p.name)}</b><small>${status}</small></span></div>
    <div class="herd" aria-label="حيوانات ${esc(p.name)}">${herdHTML(p)}</div>
  </li>`;
}
// آخر حاجة مهمة حصلت: الحمار، البيع، المقايضة، واللي ما معهوش
function newsHTML(v, nameOf) {
  const quiet = ['reveal', 'bid', 'end'];
  const e = [...v.log].reverse().find(x => !quiet.includes(x.t));
  return e ? `<p class="news" role="status">${logText(e, nameOf)}</p>` : '';
}
// زريبتي: حيواناتي على صينية فوق خشب الفلوس، وعددهم على الجنب
function trayHTML(p, v, me) {
  const turn = actorOf(v) === me;
  const lead = v.phase.bidder === me;
  return `<section class="mine ${turn ? 'turn' : ''} ${lead ? 'lead' : ''}" aria-label="زريبتك" ${turn ? 'aria-current="true"' : ''}>
    <div class="mine-tag">${turn ? '<span class="mine-flag">دورك</span>' : ''}<b>زريبتك</b><small>${lead ? 'إنت أعلى مزايد' : `${p.herd.length} حيوان`}</small></div>
    <div class="herd tray">${herdHTML(p)}</div>
  </section>`;
}

export function tableHTML(v, me, ui, extra = '') {
  const { picked, draft } = ui;
  const state = v;
  const nameOf = id => esc(v.players.find(p => p.id === id)?.name ?? '');
  const stageHTML = v => stage(v, me, ui, nameOf);
  const mine = v.players.find(p => p.id === me);
  const over = v.phase.type === 'over';
  // وإنت بتلعب فوق الخصوم بس، وحيواناتك تحت. في النتيجة الكل يظهر
  const pens = v.players.map((p, i) => ({ p, i })).filter(x => over || x.p.id !== me);
  return `
  <header class="top">
    <span class="mark">زريبه</span>
    <div class="seats">${extra}</div>
  </header>
  <main class="table">
    <ul class="pens" data-n="${pens.length}" style="--n:${pens.length}">${pens.map(x => penHTML(x.p, v, me, ui, x.i)).join('')}</ul>
    <section class="stage-area" aria-label="الترابيزة">${newsHTML(v, nameOf)}${stageHTML(v)}</section>
  </main>
  ${over ? '' : `<footer class="dock">${trayHTML(mine, v, me)}<div class="wood"><div class="dockin">
    <div class="hand" aria-label="فلوسك">${mine.money.filter(m => !(slotOpen(v, me, ui) && picked.has(m.id))).sort((a, b) => a.v - b.v).map(m => moneyHTML(m, picked.has(m.id))).join('') || '<span class="purse">مفيش ورق في إيدك</span>'}</div>
    <div class="purse">معاك ${sum(mine.money)}<small>${picked.size ? `مختار ${picked.size} ورقة بـ ${sum(mine.money.filter(m => picked.has(m.id)))}` : v.phase.type === 'auction' ? 'اختار ورق وزايد بمجموعه' : slotOpen(v, me, ui) ? 'اسحب ورقك للخانة، أو دوس عليه' : 'دوس على الورق عشان تختاره'}</small></div>
    ${pickedBid(v, me, ui)}
  </div></div></footer>`}${revealHTML(v, me, ui)}`;
}

function bidControls(v, me, ui, count) {
  const ph = v.phase;
  const min = ph.bid + (count ? 1 : 10);
  const quick = (count ? [1, 2] : [10, 50, 100]).map(d => `<button class="btn g" data-bid="${ph.bid + d}">${count ? `${ph.bid + d} ورقة` : `زوّد ${d}`}</button>`).join('');
  return `<div class="row">${quick}</div>
    <div class="custom">
      <input class="bid-input" name="amount" type="number" inputmode="numeric" min="${min}" step="${count ? 1 : 10}" value="${esc(ui.amount || '')}" placeholder="${count ? 'عدد الورق' : 'اكتب مبلغك'}" aria-label="${count ? 'عدد الورق' : 'مبلغ المزايدة'}">
      <button class="btn q" data-do="bidTyped">زايد</button>
    </div>`;
}
// وإنت بتزايد: دوس على ورقك وزايد بمجموعه من رف الفلوس
function pickedBid(v, me, ui) {
  const ph = v.phase;
  if (ph.type !== 'auction' || ph.auctioneer === me || (ph.banned || []).includes(me)) return '';
  const count = ph.mode === 'count';
  const chosen = v.players.find(p => p.id === me).money.filter(m => ui.picked.has(m.id));
  if (!chosen.length) return '';
  const total = count ? chosen.length : sum(chosen);
  const min = ph.bid + (count ? 1 : 10);
  const unit = count ? ' ورقة' : '';
  return total >= min
    ? `<button class="btn g" data-bid="${total}">زايد بالمختار: ${total}${unit}</button>`
    : `<p class="hint">المختار ${total}${unit}، ومحتاج ${min} على الأقل</p>`;
}

// ورق فلوس مقلوب على الترابيزة. الورقة الجديدة بس هي اللي بتتحرك وهي بتنزل
const shown = new Map();
function downCards(key, count, tags = []) {
  const before = shown.get(key) || 0;
  shown.set(key, count);
  const cards = Array.from({ length: count }, (_, i) => `<span class="down ${i >= before ? 'in' : ''}" style="--r:${((i * 37) % 21) - 10}deg;--d:${Math.max(0, i - before) * 110}ms"><img src="art/back-money.webp" alt="">${tags[i] || ''}</span>`).join('');
  return `<div class="downs ${count ? '' : 'none'}">${cards || '<span class="slot">مكان الورق</span>'}</div>`;
}
const countOf = (p, animal) => p.herd.filter(c => c.kind !== 'pedigree' && c.animal === animal).length;
// هل عندي خانة عرض مفتوحة دلوقتي؟ (بجهز مقايضة، أو حد بيقايضني)
function slotOpen(v, me, ui) {
  const ph = v.phase;
  if (ph.type === 'trade') return (ph.actor || ph.target) === me;
  if ((ph.type !== 'turn' && ph.type !== 'retrade') || !ui.draft || v.players[v.turn].id !== me) return false;
  return tradeablePairs(v, me).some(x => x.target === ui.draft.target && x.animal === ui.draft.animal);
}
function slotHTML(p, ui) {
  const chosen = p.money.filter(m => ui.picked.has(m.id)).sort((a, b) => a.v - b.v);
  return `<div class="dropzone ${chosen.length ? 'filled' : ''}" aria-label="خانة عرضك">${chosen.map(m => moneyHTML(m, true)).join('') || '<span>اسحب ورقك هنا</span>'}</div>`;
}
function duelSide(v, ui, id, animal, n, key, count, note, mySlot) {
  const p = v.players.find(x => x.id === id);
  const card = { kind: animal === 'rat' ? 'rat' : 'animal', animal };
  return `<div class="side">
    <div class="side-who">${faceOf(ui, p)}<b>${esc(p.name)}</b></div>
    <div class="stake n${n}">${Array.from({ length: n }, () => cardHTML(card, 'mini')).join('')}</div>
    ${!mySlot || count ? downCards(key, count) : ''}${mySlot ? slotHTML(p, ui) : ''}
    <p class="tally">${note}</p>
  </div>`;
}
// المقايضة: الطرفين قصاد بعض، كروت الحيوان في النص، وتحت كل واحد ورقه المقلوب
function duel(v, ui, { from, target, animal, n, key, offer, counter, fromNote, targetNote, title, controls, slot }) {
  return `<div class="arena solo duel"><div class="panel">
    <h2>${title}</h2>
    <div class="versus">
      ${duelSide(v, ui, from, animal, n, key + '-a', offer, fromNote, slot === from)}
      <span class="vs" aria-hidden="true">ضد</span>
      ${duelSide(v, ui, target, animal, n, key + '-b', counter, targetNote, slot === target)}
    </div>
    ${controls}
  </div></div>`;
}
const tallyText = n => (n ? `حط ${n} ورقة` : 'لسه ما حطش ورق');

// قايمة المقايضة مفتوحة لأنهي لاعب في أنهي لحظة
let menu = '';

function stage(v, me, ui, nameOf) {
  const { picked, draft } = ui;
  const state = v;
  const ph = v.phase, cur = v.players[v.turn];
  const box = (card, panel, cls = '') => `<div class="arena ${card ? '' : 'solo'} ${cls}">${card ? `<div class="podium">${card}</div>` : ''}<div class="panel">${panel}</div></div>`;

  if (ph.type === 'over') {
    const sorted = ph.scores.slice().sort((a, b) => b.total - a.total);
    return box('', `<h2>${state.winnerIds.map(nameOf).join(' و ')} كسب${state.winnerIds.length > 1 ? 'وا' : ''}</h2>
      <ol class="scores">${sorted.map(s => `<li class="${state.winnerIds.includes(s.id) ? 'win' : ''}"><span>${nameOf(s.id)}<br><small>${s.sets.map(a => NAME[a]).join('، ') || 'مفيش طقم كامل'}${s.ratPenalty ? `، الفيران شالت ${NAME[s.ratPenalty]}` : ''}</small></span><b>${s.total}</b></li>`).join('')}</ol>
      ${v.overActions || ''}`);
  }

  if (ph.type === 'turn' || ph.type === 'retrade') {
    const mineTurn = cur.id === me;
    if (!mineTurn) return box(`<div class="card back" role="img" aria-label="ضهر الكارت"><div class="cardback"><span class="wordmark">زريبه</span></div></div>`, `<h2>دور ${esc(cur.name)}</h2><p>مستنيين يقلب كارت أو يقايض.</p>`);
    const pairs = tradeablePairs(v, me).filter(x => ph.type === 'turn' || (x.target === ph.target && x.animal === ph.animal));
    if (draft && pairs.some(x => x.target === draft.target && x.animal === draft.animal)) {
      const mineP = v.players.find(p => p.id === me), other = v.players.find(p => p.id === draft.target);
      const n = countOf(mineP, draft.animal) === 2 && countOf(other, draft.animal) === 2 ? 2 : 1;
      const worth = sum(mineP.money.filter(m => picked.has(m.id)));
      // اللي معاهوش ولا ورقة يبعت عرض فاضي، من غير كده دوره يقف بعد ما الكوتشينة تخلص
      const broke = !mineP.money.length;
      return duel(v, ui, { slot: me, from: me, target: draft.target, animal: draft.animal, n, key: `draft-${v.log.length}-${draft.target}-${draft.animal}`,
        offer: 0, counter: 0, title: `هتقايض ${nameOf(draft.target)} على ${NAME[draft.animal]}`,
        fromNote: broke ? 'معاكش ورق، ابعت العرض فاضي' : picked.size ? `${picked.size} ورقة، قيمتهم ${worth} (إنت بس اللي شايف)` : 'اسحب ورقك من تحت للخانة', targetNote: 'مستني عرضك',
        controls: `<div class="row"><button class="btn g" data-do="trade" ${broke ? 'data-empty="1"' : ''}>ابعت العرض (${picked.size} ورقة)</button><button class="btn q" data-pair="${draft.target}|${draft.animal}">رجوع</button></div>` });
    }
    const list = `<div class="pick" aria-label="قايض على">${pairs.map(x =>
      `<button data-pair="${x.target}|${x.animal}"><img src="art/${x.animal}.webp" alt="">${NAME[x.animal]} مع ${nameOf(x.target)}</button>`).join('')}</div>`;
    if (ph.type === 'retrade') return box('', `<h2>تعادل!</h2><p>اتعادلتوا، عيد العرض مرة كمان. لو اتعادلتوا تاني الحيوان ليك ببلاش.</p>${list}`);
    const back = '<div class="card back" role="img" aria-label="ضهر الكارت"><div class="cardback"><span class="wordmark">زريبه</span></div></div>';
    const key = `${me}-${v.log.length}`;
    if (menu === key && pairs.length) return box(back, `<h2>هتقايض على إيه؟</h2>${list}<div class="row"><button class="btn q" data-do="closeTrade">رجوع</button></div>`);
    const option = (label, hint, attrs, locked) => `<button class="choice ${locked ? 'locked' : ''}" ${locked ? `aria-disabled="true" data-do="locked" data-why="${locked}"` : attrs}><b>${label}</b><small>${locked || hint}</small></button>`;
    return box(back, `<h2>دورك يا ${esc(cur.name)}، تعمل إيه؟</h2>
      <div class="choices">
        ${option('اسحب كارت', 'يتعرض للمزاد على الكل', 'data-do="reveal"', v.deckCount ? '' : 'الورق خلص')}
        ${option('اعمل مقايضة', 'على حيوان معاك منه', `data-do="openTrade" data-key="${key}"`, pairs.length ? '' : 'مفيش حد معاه نفس حيواناتك')}
      </div>`);
  }

  if (ph.type === 'auction') {
    const count = ph.mode === 'count';
    const amIAuctioneer = ph.auctioneer === me;
    const callNames = ['واحد', 'اتنين', 'اتباعت'];
    const controls = amIAuctioneer
      ? `<button class="btn r" data-do="call">${ph.bidder ? callNames[ph.calls] : callNames[ph.calls] + (ph.calls === 2 ? ' (ليك ببلاش)' : '')}</button>`
      : (ph.banned || []).includes(me) ? '<p>فلوسك ما كفتش، استنى المزاد الجاي.</p>'
      : bidControls(v, me, ui, count);
    // الزيادة = السعر الحالي ناقص المزايدة اللي قبلها في نفس المزاد
    const before = v.log[v.log.length - 2];
    const raise = ph.bid - (before?.t === 'bid' ? before.amount : 0);
    return box(cardHTML(ph.card, 'stage'), `
      <h2>${count ? `مزاد سلالة ${NAME[ph.card.animal]}، بعدد الورق` : `مزاد ${NAME[ph.card.animal]}`}</h2>
      <p>مدير المزاد: ${nameOf(ph.auctioneer)}</p>
      <div class="now">
        <div class="eartag"><span>${count ? 'عدد الورق' : 'السعر'}</span><div class="price">${ph.bid}</div></div>
        <div class="leader">${ph.bidder ? `<small>آخر واحد زوّد</small>${faceOf(ui, v.players.find(p => p.id === ph.bidder))}<b>${nameOf(ph.bidder)}</b><strong class="raise"><bdi dir="ltr">+${raise}</bdi>${count ? ' ورقة' : ''}</strong>` : '<b>مين يفتح؟</b>'}</div>
      </div>
      ${controls}`, 'auction');
  }

  if (ph.type === 'settle') {
    const count = ph.mode === 'count';
    const unit = count ? ' ورقة' : '';
    const wallet = ph.auctioneer === me ? v.players.find(p => p.id === me).money : [];
    const canBuy = count ? wallet.length >= ph.bid : sum(wallet) >= ph.bid;
    return box(cardHTML(ph.card, 'stage'), ph.auctioneer === me
      ? `<h2>اتباعت لـ${nameOf(ph.bidder)} بـ${ph.bid}${unit}</h2><p>${canBuy ? 'تبيع وتاخد الفلوس، ولا تدفع إنت نفس السعر وتاخده؟' : 'معاكش اللي يكفي تاخده، بيعه وخد الفلوس.'}</p>
         <div class="row"><button class="btn" data-settle="0">بيع</button>${canBuy ? `<button class="btn g" data-settle="1">هاخده أنا بـ${ph.bid}${unit}</button>` : ''}</div>`
      : `<h2>${nameOf(ph.auctioneer)} بيقرر</h2><p>مستنيين قرار البيع لـ${nameOf(ph.bidder)}.</p>`);
  }

  if (ph.type === 'pay') {
    const count = ph.mode === 'count';
    const wallet = ph.buyer === me ? v.players.find(p => p.id === me).money : [];
    const canPay = count ? wallet.length >= ph.bid : sum(wallet) >= ph.bid;
    return box(cardHTML(ph.card, 'stage'), ph.buyer === me
      ? `<h2>ادفع ${ph.bid}${count ? ' ورقة' : ''} لـ${nameOf(ph.seller)}</h2><p>${!canPay ? 'اللي معاك مش مكفي. فلوسك هتتكشف والمزاد هيتعاد.' : `${count ? 'أي ورق، حتى الأصفار.' : 'مفيش فكة.'} اختار من تحت.`}</p>
         <div class="row">${canPay ? '<button class="btn" data-do="pay">ادفع</button>' : '<button class="btn r" data-do="cannot">مش معايا</button>'}</div>`
      : `<h2>${nameOf(ph.buyer)} بيدفع</h2><p>${ph.bid}${count ? ' ورقة' : ''} لـ${nameOf(ph.seller)}.</p>`);
  }

  if (ph.type === 'rat') {
    const who = ph.order[ph.pos % ph.order.length];
    let from = 0;
    v.log.forEach((e, i) => { if (e.t === 'reveal') from = i; });
    const tags = v.log.slice(from).filter(e => e.t === 'ratPass').map(e => faceOf(ui, v.players.find(p => p.id === e.by)));
    return `<div class="arena solo ratpit"><div class="panel">
      <h2>الفار طلع!</h2>
      <div class="rat-spot">${cardHTML(ph.card, 'stage')}${downCards(`rat-${ph.card.uid}`, ph.potCount, tags)}</div>
      <p class="pot-count" role="status"><b>${ph.potCount}</b> ورقة على الفار</p>
      ${who === me
        ? `<p>اختار ورقة واحدة من تحت وحطها وعدّي، ولا خد الفار بكل اللي عليه.</p><div class="row"><button class="btn g" data-do="ratPass">حط الورقة وعدّي</button><button class="btn r" data-do="ratTake">خد الفار والفلوس</button></div>`
        : `<p>الدور على ${nameOf(who)}</p>`}
    </div></div>`;
  }

  if (ph.type === 'trade') {
    const isRat = ph.animal === 'rat';
    const actor = ph.actor || ph.target;
    const answered = ph.counterCount != null; // التاني حط ورق قصاد العرض
    const myMove = actor === me;
    const inTrade = me === ph.from || me === ph.target;
    const mineP = v.players.find(p => p.id === me);
    const placed = (me === ph.from ? ph.offer : me === ph.target ? ph.counter : null) || [];
    const adding = myMove ? mineP.money.filter(m => picked.has(m.id)) : [];
    const note = (id, count) => {
      if (id !== me) return tallyText(count);
      const now = placed.length ? `حاطط ${placed.length} ورقة بـ ${sum(placed)}` : '';
      const next = adding.length ? `${now ? 'وهتزوّد' : 'هتحط'} ${adding.length} ورقة بـ ${sum(adding)}` : '';
      return [now, next].filter(Boolean).join('، ') || tallyText(0);
    };
    const put = label => mineP.money.length ? `<button class="btn g" data-do="counter">${label}</button>` : '';
    let controls;
    if (myMove && !answered) controls = `<p>تقبل وتاخد ورقه، ولا تسحب ورقك للخانة وتحطه قصاده؟</p><div class="row"><button class="btn" data-do="accept">اقبل العرض</button>${put(`حط ${picked.size} ورقة قصاده`)}</div>`;
    else if (myMove) controls = `<p>${mineP.money.length ? 'تكشفوا دلوقتي، ولا تزوّد ورق وترجّعله الدور؟' : 'معاكش ورق تزوّده، اكشفوا.'}</p><div class="row"><button class="btn" data-do="show">اكشفوا الورق</button>${put(`زوّد ${picked.size} ورقة`)}</div>`;
    else {
      // إلغاء: لصاحب المقايضة، قبل ما التاني يحط حاجة (ph.actor يعني السيرفر بيدعم الإلغاء)
      const cancel = me === ph.from && !answered && ph.actor && ph.round === 1 ? '<div class="row"><button class="btn q" data-do="cancelTrade">الغي المقايضة</button></div>' : '';
      controls = `<p>مستنيين ${nameOf(actor)} ${answered ? 'يكشف ولا يزوّد' : 'يقبل ولا يحط ورق'}.</p>${cancel}`;
    }
    const since = ph.since ?? v.log.map(e => e.t).lastIndexOf('tradeOffer');
    return duel(v, ui, { slot: myMove && inTrade && mineP.money.length ? me : null, from: ph.from, target: ph.target, animal: ph.animal, n: ph.n, key: `trade-${since}`,
      offer: ph.offerCount, counter: ph.counterCount || 0,
      title: `${nameOf(ph.from)} بيقايض ${nameOf(ph.target)} على ${ph.n > 1 ? 'كارتين ' : ''}${NAME[ph.animal]}${isRat ? ' (اللي يدفع أكتر يتخلص منه)' : ''}`,
      fromNote: note(ph.from, ph.offerCount),
      targetNote: note(ph.target, ph.counterCount || 0),
      controls });
  }
  return box('', '');
}

export function logText(e, nameOf) {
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
    case 'tradeBack': return `${n(e.by)} حط ${e.cards} ورقة في المقايضة`;
    case 'tradeCancel': return `${n(e.by)} لغى المقايضة مع ${n(e.target)}`;
    case 'tradeReveal': return `${n(e.from)} و${n(e.target)} اتحدوا على ${NAME[e.animal]}`;
    case 'tradeDone': return `${n(e.winner)} كسب المقايضة على ${NAME[e.animal]}`;
    case 'end': return 'الجيم خلص';
  }
  return '';
}


// ضغطة جوه الترابيزة: يا إما تغيير في الاختيار، يا إما حركة للمحرك
export function tableClick(b, ui, toast) {
  const d = b.dataset, ids = [...ui.picked];
  if (d.money) { ui.picked.has(d.money) ? ui.picked.delete(d.money) : ui.picked.add(d.money); return 'ui'; }
  if (d.pair) { const [target, animal] = d.pair.split('|'); ui.draft = ui.draft?.target === target && ui.draft?.animal === animal ? null : { target, animal }; return 'ui'; }
  if (d.bid) return { type: 'bid', amount: +d.bid };
  if (d.settle) return { type: 'settle', buyBack: d.settle === '1' };
  switch (d.do) {
    case 'bidTyped': {
      const amount = Number(document.querySelector('.bid-input')?.value);
      if (!Number.isInteger(amount) || amount <= 0) { toast('اكتب الرقم الأول'); return 'ui'; }
      ui.amount = '';
      return { type: 'bid', amount };
    }
    case 'closeReveal': closeReveal(); return 'ui';
    case 'openTrade': menu = d.key; return 'ui';
    case 'closeTrade': menu = ''; return 'ui';
    case 'locked': toast(d.why); return 'ui';
    case 'reveal': return { type: 'reveal' };
    case 'call': return { type: 'call' };
    case 'pay': return { type: 'pay', money: ids };
    case 'cannot': return { type: 'pay', cannot: true };
    case 'ratPass': if (ids.length !== 1) { toast('اختار ورقة واحدة بس'); return 'ui'; } return { type: 'ratPass', money: ids[0] };
    case 'ratTake': return { type: 'ratTake' };
    case 'trade': if (!ids.length && !d.empty) { toast('اختار ورقة واحدة على الأقل'); return 'ui'; } return { type: 'trade', ...ui.draft, money: ids };
    case 'accept': return { type: 'tradeAccept' };
    case 'counter': if (!ids.length) { toast('اختار الورق من تحت الأول'); return 'ui'; } return { type: 'tradeCounter', money: ids };
    case 'show': return { type: 'tradeShow' };
    case 'cancelTrade': return { type: 'tradeCancel' };
  }
  return null;
}

// Enter في خانة المبلغ = زايد، واللي بتكتبه يفضل حتى لو الشاشة اتحدثت
export function bindBidInput(root, ui) {
  root.addEventListener('input', e => { if (e.target.matches('.bid-input')) ui.amount = e.target.value; });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.bid-input')) { e.preventDefault(); root.querySelector('[data-do="bidTyped"]')?.click(); } });
}

// ---------- لحظة الكشف: للطرفين بس ----------
// كل لاعب بيشوف الكشف مرة واحدة. اللي حصل قبل ما تفتح الصفحة ما يطلعش تاني
const seen = new Map();
let base = null, lastLength = 0, open = null, flipped = '';
export function closeReveal() { if (open) seen.set(open.me, open.at + 1); open = null; }
function pendingReveal(v, me) {
  if (base === null || v.log.length < lastLength) { base = v.log.length; seen.clear(); }
  lastLength = v.log.length;
  for (let i = seen.get(me) ?? base; i < v.log.length; i++) {
    const e = v.log[i];
    if (e.t === 'tradeReveal' && (e.from === me || e.target === me)) return { me, at: i, e };
    if (e.t === 'tradeAccept' && (e.from === me || e.by === me)) return { me, at: i, e };
  }
  return null;
}
const faceUp = (values, total) => values
  ? `<div class="faceup">${values.slice().sort((a, b) => a - b).map((x, i) => `<span class="card flip" style="--d:${i * 120}ms"><img src="art/money-${x}.webp" alt=""><b>${x}</b></span>`).join('') || '<em>ولا ورقة</em>'}</div><p class="total">المجموع ${total}</p>`
  : `<p class="total">المجموع ${total}</p>`;
function revealHTML(v, me, ui) {
  open = pendingReveal(v, me);
  if (!open) return '';
  const { e } = open;
  const accepted = e.t === 'tradeAccept';
  const target = accepted ? e.by : e.target;
  const mineIsFrom = e.from === me;
  const other = v.players.find(p => p.id === (mineIsFrom ? target : e.from));
  const isRat = e.animal === 'rat';
  const tie = !accepted && e.a === e.b;
  // مين كسب: في القبول المبادر، وفي التعادل التاني المبادر برضه
  const fromWins = accepted || e.a > e.b || (tie && e.round === 2);
  const iWin = mineIsFrom === fromWins;
  const name = NAME[e.animal];
  const title = accepted ? (mineIsFrom ? `${esc(other.name)} قبل عرضك` : 'قبلت العرض')
    : tie && e.round !== 2 ? 'تعادل!' : iWin ? 'كسبت!' : 'خسرت';
  const outcome = tie && e.round !== 2 ? 'كل واحد استرد ورقه، والمقايضة هتتعاد.'
    : isRat ? ((accepted ? mineIsFrom : iWin) ? 'اتخلصت من الفار.' : 'الفار بقى معاك.')
    : (accepted ? mineIsFrom : iWin) ? `${name} من نصيبك.` : `${name} من نصيب ${esc(other.name)}.`;
  const columns = accepted
    ? `<div><h3>${mineIsFrom ? 'ورقك اللي اتقبل' : `ورق ${esc(other.name)}، بقى معاك`}</h3>${faceUp(e.ao, e.amount)}</div>`
    : `<div><h3>ورق ${esc(other.name)}</h3>${faceUp(mineIsFrom ? e.bo : e.ao, mineIsFrom ? e.b : e.a)}</div>
       <div><h3>ورقك</h3>${faceUp(mineIsFrom ? e.ao : e.bo, mineIsFrom ? e.a : e.b)}</div>`;
  const key = `${me}-${open.at}`;
  const fresh = flipped !== key;
  flipped = key;
  const mood = accepted || (tie && e.round !== 2) ? 'even' : iWin ? 'won' : 'lost';
  return `<div class="veil ${fresh ? 'fresh' : ''}"><div class="reveal ${mood}" role="dialog" aria-modal="true" aria-label="نتيجة المقايضة">
    <h2>${title}</h2>
    <div class="columns">${columns}</div>
    <p class="outcome">${outcome}</p>
    <button class="btn g" data-do="closeReveal">تمام</button>
  </div></div>`;
}

// ---------- سحب الورق من الإيد للخانة وبالعكس (لمس أو ماوس) ----------
export function bindDrag(root, picks, rerender) {
  let drag = null, swallow = false;
  const stop = () => { drag?.ghost?.remove(); document.querySelector('.dropzone.over')?.classList.remove('over'); drag = null; };
  const zoneAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.dropzone, .dock');
  root.addEventListener('pointerdown', e => {
    const card = e.target.closest('[data-money]');
    swallow = false;
    if (!card || e.button > 0 || !root.querySelector('.dropzone')) return;
    drag = { id: card.dataset.money, card, x: e.clientX, y: e.clientY, ghost: null };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      const box = drag.card.getBoundingClientRect();
      drag.ghost = drag.card.cloneNode(true);
      drag.ghost.classList.add('ghost');
      drag.ghost.style.width = box.width + 'px';
      document.body.append(drag.ghost);
    }
    e.preventDefault();
    drag.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    root.querySelector('.dropzone')?.classList.toggle('over', !!zoneAt(e)?.matches('.dropzone'));
  }, { passive: false });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const moved = !!drag.ghost, id = drag.id, where = moved && zoneAt(e);
    stop();
    if (!moved) return;
    swallow = true; // الضغطة اللي بتيجي بعد السحب ما تتحسبش
    setTimeout(() => (swallow = false), 0);
    if (where?.matches('.dropzone')) picks().add(id);
    else if (where) picks().delete(id);
    rerender();
  });
  addEventListener('pointercancel', stop);
  root.addEventListener('click', e => { if (swallow) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

// لافتة الدخول: بتظهر ثانيتين فوق الترابيزة ومش بتمنع أي ضغطة
export function splash(text = 'يلا نزرب!') {
  document.querySelector('.splash')?.remove();
  const s = document.createElement('div');
  s.className = 'splash';
  s.setAttribute('role', 'status');
  s.innerHTML = `<span class="wordmark">${esc(text)}</span>`;
  document.body.append(s);
  setTimeout(() => s.remove(), 2100);
}
