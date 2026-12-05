// زريبه: محرك القوانين. دوال نقية: reduce(state, action) => state جديدة، و viewFor تخفي أسرار كل لاعب.

export const ANIMALS = [
  { id: 'rooster', name: 'الديك', value: 10 },
  { id: 'goose', name: 'الوزة', value: 40 },
  { id: 'cat', name: 'القطة', value: 90 },
  { id: 'dog', name: 'الكلب', value: 160 },
  { id: 'sheep', name: 'الخروف', value: 250 },
  { id: 'goat', name: 'المعزة', value: 350 },
  { id: 'donkey', name: 'الحمار', value: 500 },
  { id: 'pig', name: 'الخنزير', value: 650 },
  { id: 'cow', name: 'البقرة', value: 800 },
  { id: 'horse', name: 'الحصان', value: 1000 },
];
export const VALUE = Object.fromEntries(ANIMALS.map(a => [a.id, a.value]));
export const NAME = { ...Object.fromEntries(ANIMALS.map(a => [a.id, a.name])), rat: 'الفار' };
export const START_MONEY = [0, 0, 10, 10, 10, 20, 50];
export const DONKEY_PAY = [50, 100, 200, 500];
export const PEDIGREE_BONUS = 250;
export const DEFAULT_OPTIONS = { rats: true, pedigree: true, moneyScores: true, doubleAuction: false };

class RuleError extends Error {}
const fail = msg => { throw new RuleError(msg); };
export { RuleError };

// ---------- خلط الورق ----------
// في اللعب: رقم عشوائي جديد من crypto لكل تبديلة، ومن غير انحياز، فكل ترتيب ممكن وبنفس الفرصة
function secureInt(n) {
  const limit = 2 ** 32 - (2 ** 32 % n);
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}
// للاختبارات بس: بذرة ثابتة تدّي نفس الترتيب
function seededInt(seed) {
  let s = seed >>> 0 || 1;
  return n => Math.floor(((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * n);
}
function shuffle(arr, randInt) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- الإعداد ----------
export function newGame({ players, options = {}, seed }) {
  if (players.length < 3 || players.length > 6) fail('اللعب من 3 لـ 6 لاعبين');
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let uid = 0;
  const cards = [];
  for (const a of ANIMALS) for (let i = 0; i < 4; i++) cards.push({ uid: ++uid, kind: 'animal', animal: a.id });
  if (opts.pedigree) for (const a of ANIMALS) cards.push({ uid: ++uid, kind: 'pedigree', animal: a.id });
  if (opts.rats) for (let i = 0; i < 4; i++) cards.push({ uid: ++uid, kind: 'rat', animal: 'rat' });
  let mid = 0;
  const state = {
    seq: 0,
    options: opts,
    deck: shuffle(cards, seed === undefined ? secureInt : seededInt(seed)),
    donkeysSeen: 0,
    players: players.map(p => ({
      id: p.id, name: p.name,
      money: START_MONEY.map(v => ({ id: `m${++mid}`, v })),
      herd: [],
    })),
    moneyUid: mid,
    turn: 0,
    phase: { type: 'turn' },
    log: [],
    winnerIds: null,
  };
  return state;
}

// ---------- أدوات ----------
const clone = s => structuredClone(s);
const P = (s, id) => s.players.find(p => p.id === id) || fail('لاعب مش موجود');
const idx = (s, id) => s.players.findIndex(p => p.id === id);
const current = s => s.players[s.turn];
const sum = cards => cards.reduce((t, c) => t + c.v, 0);
const countOf = (p, animal) => p.herd.filter(c => c.kind !== 'pedigree' && c.animal === animal).length;
function log(s, entry) { s.log.push({ n: s.log.length + 1, ...entry }); }

function takeMoney(player, ids) {
  const set = new Set(ids);
  if (set.size !== ids.length) fail('ورقة متكررة');
  const out = player.money.filter(m => set.has(m.id));
  if (out.length !== ids.length) fail('الورق ده مش معاك');
  player.money = player.money.filter(m => !set.has(m.id));
  return out;
}

// الحيوانات اللي اتجمعت كاملة (4 عند لاعب واحد)
function completedTypes(s) {
  return ANIMALS.map(a => a.id).filter(id => s.players.some(p => countOf(p, id) === 4));
}
function animalsInPlay(s) {
  // أنواع الحيوانات الموجودة في اللعبة (كلها عشرة)
  return ANIMALS.map(a => a.id);
}
function gameOver(s) {
  if (s.deck.length) return false;
  return animalsInPlay(s).every(id => s.players.some(p => countOf(p, id) === 4));
}

function tradeablePairs(s, pid) {
  const me = P(s, pid);
  const out = [];
  for (const other of s.players) {
    if (other.id === pid) continue;
    for (const a of [...ANIMALS.map(x => x.id), 'rat']) {
      const mine = countOf(me, a), theirs = countOf(other, a);
      if (mine && theirs && !(a !== 'rat' && (mine === 4 || theirs === 4))) out.push({ target: other.id, animal: a });
    }
  }
  return out;
}
export { tradeablePairs };

function advanceTurn(s) {
  if (gameOver(s)) return finish(s);
  for (let k = 1; k <= s.players.length; k++) {
    const i = (s.turn + k) % s.players.length;
    s.turn = i;
    if (s.deck.length || tradeablePairs(s, s.players[i].id).length) { s.phase = { type: 'turn' }; return; }
  }
  // مفيش حد يقدر يقايض والكوتشينة خلصت
  finish(s);
}

// ---------- الحساب ----------
export function scorePlayer(s, p) {
  const full = ANIMALS.filter(a => countOf(p, a.id) === 4).map(a => a.id);
  let sets = full.slice();
  const rats = p.herd.filter(c => c.kind === 'rat').length;
  let ratPenalty = null;
  if (rats === 4 && sets.length) {
    sets.sort((a, b) => VALUE[a] - VALUE[b]);
    ratPenalty = sets.shift();
  }
  const peds = p.herd.filter(c => c.kind === 'pedigree').map(c => c.animal);
  let base = 0, after = 0;
  for (const a of sets) base += VALUE[a] + (peds.includes(a) ? PEDIGREE_BONUS : 0);
  for (const a of peds) if (!sets.includes(a)) after += PEDIGREE_BONUS;
  const money = s.options.moneyScores ? sum(p.money) : 0;
  const total = base * sets.length + after + money;
  return { id: p.id, sets, ratPenalty, base, multiplier: sets.length, pedigreeAfter: after, money, total };
}

function finish(s) {
  const scores = s.players.map(p => scorePlayer(s, p));
  const best = Math.max(...scores.map(x => x.total));
  s.phase = { type: 'over', scores };
  s.winnerIds = scores.filter(x => x.total === best).map(x => x.id);
  log(s, { t: 'end', scores });
}

// ---------- قلب كارت ----------
function reveal(s) {
  const card = s.deck.shift();
  const auctioneer = current(s).id;
  log(s, { t: 'reveal', by: auctioneer, card });
  if (card.kind === 'animal' && card.animal === 'donkey') {
    const pay = DONKEY_PAY[s.donkeysSeen++];
    for (const p of s.players) p.money.push({ id: `m${++s.moneyUid}`, v: pay });
    log(s, { t: 'donkey', pay });
  }
  if (card.kind === 'rat') {
    const start = (s.turn + 1) % s.players.length;
    s.phase = { type: 'rat', card, auctioneer, order: s.players.map((_, i) => s.players[(start + i) % s.players.length].id), pos: 0, pot: [] };
    return;
  }
  s.phase = { type: 'auction', card, auctioneer, mode: card.kind === 'pedigree' ? 'count' : 'value', bid: 0, bidder: null, calls: 0 };
}

// ---------- الحركات ----------
export function reduce(state, action) {
  if (state.phase.type === 'over') fail('الجيم خلص');
  const s = clone(state);
  s.seq++;
  const by = action.by;
  const ph = s.phase;

  switch (action.type) {
    case 'reveal': {
      if (ph.type !== 'turn' || current(s).id !== by) fail('مش دورك');
      if (!s.deck.length) fail('الكوتشينة خلصت، قايض بس');
      reveal(s);
      break;
    }

    // ----- مزاد عادي أو مزاد السلالة -----
    case 'bid': {
      if (ph.type !== 'auction') fail('مفيش مزاد');
      if (by === ph.auctioneer) fail('مدير المزاد ما يزايدش');
      if (ph.banned?.includes(by)) fail('فلوسك ما كفتش، استنى المزاد الجاي');
      const amount = action.amount | 0;
      const min = ph.mode === 'value' ? ph.bid + 10 : ph.bid + 1;
      if (amount < min) fail(`أقل مزايدة ${min}`);
      if (ph.mode === 'value' && amount % 10) fail('المزايدة بالعشرات');
      ph.bid = amount; ph.bidder = by; ph.calls = 0;
      log(s, { t: 'bid', by, amount, mode: ph.mode });
      break;
    }
    case 'call': { // واحد، اتنين، اتباعت
      if (ph.type !== 'auction' || by !== ph.auctioneer) fail('مدير المزاد بس');
      ph.calls++;
      if (ph.calls < 3) break;
      if (!ph.bidder) { // محدش زايد: مدير المزاد ياخده ببلاش
        P(s, by).herd.push(ph.card);
        log(s, { t: 'free', to: by, card: ph.card });
        advanceTurn(s);
        break;
      }
      s.phase = { type: 'settle', card: ph.card, auctioneer: ph.auctioneer, mode: ph.mode, bid: ph.bid, bidder: ph.bidder, banned: ph.banned || [] };
      break;
    }
    case 'settle': { // مدير المزاد: يبيع أو يشتري بنفس السعر
      if (ph.type !== 'settle' || by !== ph.auctioneer) fail('مدير المزاد بس');
      const me = P(s, by);
      if (action.buyBack && (ph.mode === 'value' ? sum(me.money) < ph.bid : me.money.length < ph.bid)) fail('معاكش اللي يكفي تاخده، بيعه');
      const buyer = action.buyBack ? ph.auctioneer : ph.bidder;
      const seller = action.buyBack ? ph.bidder : ph.auctioneer;
      s.phase = { ...ph, type: 'pay', buyer, seller };
      break;
    }
    case 'pay': {
      if (ph.type !== 'pay' || by !== ph.buyer) fail('مش إنت اللي بتدفع');
      const payer = P(s, by);
      const canPay = ph.mode === 'value' ? sum(payer.money) >= ph.bid : payer.money.length >= ph.bid;
      if (action.cannot && canPay) fail('معاك اللي يكفي، لازم تدفع');
      if (!canPay) {
        // معهوش: فلوسه تتكشف والمزاد يتعاد
        log(s, { t: 'bust', by, money: payer.money.map(m => m.v) });
        s.phase = { type: 'auction', card: ph.card, auctioneer: ph.auctioneer, mode: ph.mode, bid: 0, bidder: null, calls: 0, banned: by === ph.auctioneer ? ph.banned || [] : [...(ph.banned || []), by] };
        break;
      }
      const pick = action.money || [];
      const chosen = payer.money.filter(m => pick.includes(m.id));
      if (ph.mode === 'value' && sum(chosen) < ph.bid) fail(`لازم تدفع ${ph.bid} على الأقل`);
      if (ph.mode === 'count' && chosen.length !== ph.bid) fail(`لازم تدفع ${ph.bid} ورقة`);
      const paid = takeMoney(payer, pick);
      P(s, ph.seller).money.push(...paid);
      payer.herd.push(ph.card);
      log(s, { t: 'sold', card: ph.card, to: by, from: ph.seller, price: ph.bid, mode: ph.mode, paid: paid.map(m => m.v), buyBack: by === ph.auctioneer });
      advanceTurn(s);
      break;
    }

    // ----- الفار -----
    case 'ratPass': {
      if (ph.type !== 'rat' || ph.order[ph.pos % ph.order.length] !== by) fail('مش دورك');
      const [m] = takeMoney(P(s, by), [action.money]);
      ph.pot.push({ ...m, from: by });
      ph.pos++;
      log(s, { t: 'ratPass', by });
      break;
    }
    case 'ratTake': {
      if (ph.type !== 'rat' || ph.order[ph.pos % ph.order.length] !== by) fail('مش دورك');
      const p = P(s, by);
      p.herd.push(ph.card);
      p.money.push(...ph.pot.map(({ from, ...m }) => m));
      log(s, { t: 'ratTake', by, pot: sum(ph.pot), count: ph.pot.length });
      advanceTurn(s);
      break;
    }

    // ----- المقايضة -----
    case 'trade': {
      const retry = ph.type === 'retrade';
      if (!(ph.type === 'turn' || retry) || current(s).id !== by) fail('مش دورك');
      const { target, animal } = action;
      if (retry && (target !== ph.target || animal !== ph.animal)) fail('لازم تعيد نفس المقايضة');
      if (!tradeablePairs(s, by).some(x => x.target === target && x.animal === animal)) fail('مينفعش تقايض على ده');
      const offer = takeMoney(P(s, by), action.money || []);
      const n = countOf(P(s, by), animal) === 2 && countOf(P(s, target), animal) === 2 ? 2 : 1;
      s.phase = { type: 'trade', from: by, target, animal, n, offer, counter: null, actor: target, since: s.seq, round: retry ? 2 : 1 };
      log(s, { t: 'tradeOffer', by, target, animal, n, cards: offer.length });
      break;
    }
    case 'tradeAccept': {
      if (ph.type !== 'trade' || by !== ph.target || ph.counter) fail('مش ليك');
      const a = P(s, ph.from), b = P(s, ph.target);
      b.money.push(...ph.offer);
      if (ph.animal === 'rat') moveAnimal(a, b, 'rat', ph.n); // اتخلص من الفار
      else moveAnimal(b, a, ph.animal, ph.n);
      log(s, { t: 'tradeAccept', by, from: ph.from, animal: ph.animal, n: ph.n, amount: sum(ph.offer), ao: ph.offer.map(m => m.v) });
      advanceTurn(s);
      break;
    }
    case 'tradeCancel': { // صاحب المقايضة يلغيها طول ما التاني لسه ما حطش ورق
      if (ph.type !== 'trade' || by !== ph.from) fail('مش ليك');
      if (ph.counter) fail('حط ورقه خلاص، مينفعش تلغي');
      if (ph.round !== 1) fail('بعد التعادل لازم تكمّلوا المقايضة');
      P(s, by).money.push(...ph.offer);
      s.phase = { type: 'turn' };
      log(s, { t: 'tradeCancel', by, target: ph.target, animal: ph.animal });
      break;
    }
    case 'tradeCounter': { // اللي عليه الدور يحط ورق قصاد التاني، والدور يرجع للتاني: يكشف ولا يزوّد
      if (ph.type !== 'trade' || by !== (ph.actor || ph.target)) fail('مش دورك');
      const put = takeMoney(P(s, by), action.money || []);
      if (!put.length) fail('حط ورقة واحدة على الأقل');
      if (by === ph.target) ph.counter = [...(ph.counter || []), ...put];
      else ph.offer = [...ph.offer, ...put];
      ph.actor = by === ph.from ? ph.target : ph.from;
      log(s, { t: 'tradeBack', by, cards: put.length });
      break;
    }
    case 'tradeShow': { // نكشف الاتنين: الأعلى ياخد الحيوان والفلوس تتبدّل
      if (ph.type !== 'trade' || by !== (ph.actor || ph.target)) fail('مش دورك');
      if (!ph.counter) fail('لسه مفيش ورق قصاد العرض');
      const a = P(s, ph.from), b = P(s, ph.target);
      const ta = sum(ph.offer), tb = sum(ph.counter);
      log(s, { t: 'tradeReveal', from: ph.from, target: ph.target, animal: ph.animal, a: ta, b: tb, ao: ph.offer.map(m => m.v), bo: ph.counter.map(m => m.v), round: ph.round });
      if (ta === tb && ph.round === 1) {
        a.money.push(...ph.offer); b.money.push(...ph.counter);
        s.phase = { type: 'retrade', target: ph.target, animal: ph.animal };
        break;
      }
      // تبادل الفلوس
      let winner;
      if (ta === tb) { // تعادل تاني: المبادر ياخد ببلاش وكل واحد يسترد فلوسه
        a.money.push(...ph.offer); b.money.push(...ph.counter);
        winner = a;
      } else {
        a.money.push(...ph.counter); b.money.push(...ph.offer);
        winner = ta > tb ? a : b;
      }
      const loser = winner === a ? b : a;
      if (ph.animal === 'rat') moveAnimal(winner, loser, 'rat', ph.n); // الأعلى يدّي الفار
      else moveAnimal(loser, winner, ph.animal, ph.n);
      log(s, { t: 'tradeDone', winner: winner.id, animal: ph.animal, n: ph.n });
      advanceTurn(s);
      break;
    }
    default: fail('حركة مش معروفة');
  }
  return s;
}

function moveAnimal(from, to, animal, n) {
  for (let i = 0; i < n; i++) {
    const k = from.herd.findIndex(c => c.kind !== 'pedigree' && c.animal === animal);
    if (k < 0) fail('الحيوان مش موجود');
    to.herd.push(...from.herd.splice(k, 1));
  }
}

// ---------- اللي كل لاعب يشوفه ----------
// السجل بيكبر طول الجيم وبيتبعت للكل مع كل حركة، فبنبعت اللي الترابيزة بتعرضه بس.
// القديم بيتساب مكانه فاضي {} عشان طول السجل وترتيبه ما يتغيروش (والنسخ القديمة من الصفحة تفضل شغالة).
const LOG_TAIL = 12;
function trimLog(entries, phase, pid) {
  let from = Math.max(0, entries.length - LOG_TAIL);
  const keepFrom = i => { if (i >= 0 && i < from) from = i; };
  keepFrom(entries.findLastIndex(e => !['reveal', 'bid', 'end'].includes(e.t))); // سطر "آخر حاجة حصلت"
  if (['auction', 'settle', 'pay', 'rat'].includes(phase)) keepFrom(entries.findLastIndex(e => e.t === 'reveal')); // الكارت اللي على الترابيزة
  // مقايضاتك إنت تفضل كلها، عشان لحظة الكشف ما تضيعش لو كنت بعيد عن الشاشة
  const mine = e => (e.t === 'tradeReveal' && (e.from === pid || e.target === pid)) || (e.t === 'tradeAccept' && (e.from === pid || e.by === pid));
  return entries.map((e, i) => (i >= from || mine(e) ? e : {}));
}

export function viewFor(s, pid) {
  const v = clone(s);
  delete v.seedNext;
  for (const p of v.players) {
    p.moneyCount = p.money.length;
    if (p.id !== pid && v.phase.type !== 'over') p.money = null;
  }
  const ph = v.phase;
  if (ph.type === 'trade') {
    ph.actor ||= ph.target;
    ph.offerCount = ph.offer.length; ph.offer = ph.from === pid ? ph.offer : null;
    ph.counterCount = ph.counter ? ph.counter.length : null; ph.counter = ph.target === pid ? ph.counter : null;
  }
  if (ph.type === 'rat') { ph.potCount = ph.pot.length; ph.pot = null; }
  v.deckCount = v.deck.length; v.deck = null;
  // السجل: كل واحد يشوف بس الأرقام اللي كان هيشوفها على الترابيزة
  if (ph.type !== 'over') for (const e of v.log) {
    if (e.t === 'tradeReveal' && pid !== e.from && pid !== e.target) { e.a = null; e.b = null; e.ao = null; e.bo = null; }
    if (e.t === 'tradeAccept' && pid !== e.by && pid !== e.from) { e.amount = null; e.ao = null; }
    if (e.t === 'sold' && pid !== e.to && pid !== e.from) e.paid = null;
    if (e.t === 'ratTake' && pid !== e.by) e.pot = null;
  }
  v.log = trimLog(v.log, ph.type, pid);
  return v;
}
