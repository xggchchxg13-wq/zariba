import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, reduce, viewFor, scorePlayer, tradeablePairs, RuleError } from '../supabase/functions/_shared/engine.js';

const players = [{ id: 'a', name: 'علي' }, { id: 'b', name: 'منى' }, { id: 'c', name: 'حسن' }];
const total = p => p.money.reduce((t, m) => t + m.v, 0);
const card = (kind, animal) => ({ uid: Math.random(), kind, animal });
function game(deck, opts) {
  const s = newGame({ players, seed: 1, options: opts });
  if (deck) s.deck = deck;
  return s;
}

test('الإعداد: كل لاعب معاه 0،0،10،10،10،20،50', () => {
  const s = game();
  for (const p of s.players) assert.deepEqual(p.money.map(m => m.v), [0, 0, 10, 10, 10, 20, 50]);
  assert.equal(s.deck.length, 40 + 10 + 4);
});

test('الحمار بيدّي كل اللاعبين 50 ثم 100', () => {
  let s = game([card('animal', 'donkey'), card('animal', 'donkey')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  assert.equal(total(s.players[1]), 150);
});

test('مزاد: أعلى مزايد يدفع لمدير المزاد ومفيش فكة', () => {
  let s = game([card('animal', 'cow'), card('animal', 'cat')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  s = reduce(s, { type: 'bid', by: 'b', amount: 30 });
  assert.throws(() => reduce(s, { type: 'bid', by: 'c', amount: 30 }), RuleError);
  s = reduce(s, { type: 'bid', by: 'c', amount: 40 });
  for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
  s = reduce(s, { type: 'settle', by: 'a', buyBack: false });
  const fifty = s.players[2].money.find(m => m.v === 50).id;
  s = reduce(s, { type: 'pay', by: 'c', money: [fifty] });
  assert.equal(s.players[2].herd[0].animal, 'cow');
  assert.equal(total(s.players[0]), 150);
  assert.equal(s.turn, 1);
});

test('مدير المزاد يشتري بنفس السعر', () => {
  let s = game([card('animal', 'cow'), card('animal', 'cat')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  s = reduce(s, { type: 'bid', by: 'b', amount: 20 });
  for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
  s = reduce(s, { type: 'settle', by: 'a', buyBack: true });
  const twenty = s.players[0].money.find(m => m.v === 20).id;
  s = reduce(s, { type: 'pay', by: 'a', money: [twenty] });
  assert.equal(s.players[0].herd[0].animal, 'cow');
  assert.equal(total(s.players[1]), 120);
});

test('محدش زايد: مدير المزاد ياخده ببلاش', () => {
  let s = game([card('animal', 'cat'), card('animal', 'cat')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
  assert.equal(s.players[0].herd.length, 1);
  assert.equal(total(s.players[0]), 100);
});

test('مزايدة بفلوس مش معاه: تتكشف والمزاد يتعاد', () => {
  let s = game([card('animal', 'cow'), card('animal', 'cat')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  s = reduce(s, { type: 'bid', by: 'b', amount: 500 });
  for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
  s = reduce(s, { type: 'settle', by: 'a', buyBack: false });
  s = reduce(s, { type: 'pay', by: 'b', cannot: true });
  assert.equal(s.phase.type, 'auction');
  assert.equal(s.phase.bid, 0);
  assert.equal(s.log.at(-1).t, 'bust');
  assert.throws(() => reduce(s, { type: 'bid', by: 'b', amount: 10 }), RuleError);
});

test('مزاد السلالة بعدد الورق ومن غير حد أقصى', () => {
  let s = game([card('pedigree', 'horse'), card('animal', 'cat')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  assert.equal(s.phase.mode, 'count');
  s = reduce(s, { type: 'bid', by: 'b', amount: 3 });
  s = reduce(s, { type: 'bid', by: 'c', amount: 7 });
  for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
  s = reduce(s, { type: 'settle', by: 'a', buyBack: false });
  const ids = s.players[2].money.map(m => m.id);
  assert.throws(() => reduce(s, { type: 'pay', by: 'c', money: ids.slice(0, 6) }), RuleError);
  s = reduce(s, { type: 'pay', by: 'c', money: ids });
  assert.equal(s.players[2].herd[0].kind, 'pedigree');
  assert.equal(s.players[0].money.length, 14);
});

test('الفار: كل واحد يحط ورقة لحد ما حد ياخده بالفلوس', () => {
  let s = game([card('rat', 'rat'), card('animal', 'cat')]);
  s = reduce(s, { type: 'reveal', by: 'a' });
  assert.deepEqual(s.phase.order, ['b', 'c', 'a']);
  s = reduce(s, { type: 'ratPass', by: 'b', money: s.players[1].money.find(m => m.v === 50).id });
  s = reduce(s, { type: 'ratPass', by: 'c', money: s.players[2].money.find(m => m.v === 10).id });
  s = reduce(s, { type: 'ratTake', by: 'a' });
  assert.equal(s.players[0].herd[0].kind, 'rat');
  assert.equal(total(s.players[0]), 160);
});

function withHerds(herds, deck = []) {
  const s = game(deck);
  herds.forEach((h, i) => { s.players[i].herd = h.map(a => card(a === 'rat' ? 'rat' : 'animal', a)); });
  return s;
}

test('مقايضة: القبول', () => {
  let s = withHerds([['cat'], ['cat'], []], [card('animal', 'dog')]);
  assert.deepEqual(tradeablePairs(s, 'a'), [{ target: 'b', animal: 'cat' }]);
  const zero = s.players[0].money.find(m => m.v === 0).id;
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'cat', money: [zero] });
  assert.equal(viewFor(s, 'b').phase.offer, null);
  assert.equal(viewFor(s, 'b').phase.offerCount, 1);
  s = reduce(s, { type: 'tradeAccept', by: 'b' });
  assert.equal(s.players[0].herd.length, 2);
  assert.equal(s.players[1].herd.length, 0);
});

test('مقايضة: 2 ضد 2 على الكارتين، والأعلى ياخد وتتبادل الفلوس', () => {
  let s = withHerds([['goat', 'goat'], ['goat', 'goat'], []], [card('animal', 'dog')]);
  const a50 = s.players[0].money.find(m => m.v === 50).id;
  const b20 = s.players[1].money.find(m => m.v === 20).id;
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'goat', money: [a50] });
  s = reduce(s, { type: 'tradeCounter', by: 'b', money: [b20] });
  s = reduce(s, { type: 'tradeShow', by: 'a' });
  assert.equal(s.players[0].herd.length, 4);
  assert.equal(total(s.players[0]), 70);
  assert.equal(total(s.players[1]), 130);
});

test('الكشف: قيم الورق بتظهر للطرفين بس', () => {
  let s = withHerds([['dog'], ['dog'], []], [card('animal', 'cat')]);
  const pick = (i, v) => s.players[i].money.find(m => m.v === v).id;
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'dog', money: [pick(0, 50)] });
  s = reduce(s, { type: 'tradeCounter', by: 'b', money: [pick(1, 20), pick(1, 0)] });
  s = reduce(s, { type: 'tradeShow', by: 'a' });
  const of = who => viewFor(s, who).log.find(e => e.t === 'tradeReveal');
  assert.deepEqual(of('a').bo.slice().sort((x, y) => x - y), [0, 20]);
  assert.deepEqual(of('b').ao, [50]);
  assert.equal(of('c').ao, null);
  assert.equal(of('c').bo, null);
  assert.equal(of('c').a, null);
});

test('مقايضة: تعادل مرتين فالمبادر ياخد ببلاش', () => {
  let s = withHerds([['dog'], ['dog'], []], [card('animal', 'cat')]);
  const pick = (i, v) => s.players[i].money.find(m => m.v === v).id;
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'dog', money: [pick(0, 20)] });
  s = reduce(s, { type: 'tradeCounter', by: 'b', money: [pick(1, 20)] });
  s = reduce(s, { type: 'tradeShow', by: 'a' });
  assert.equal(s.phase.type, 'retrade');
  assert.throws(() => reduce(s, { type: 'reveal', by: 'a' }), RuleError);
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'dog', money: [pick(0, 10)] });
  s = reduce(s, { type: 'tradeCounter', by: 'b', money: [pick(1, 10)] });
  s = reduce(s, { type: 'tradeShow', by: 'a' });
  assert.equal(s.players[0].herd.length, 2);
  assert.equal(total(s.players[0]), 100);
  assert.equal(total(s.players[1]), 100);
});

test('مقايضة الفار: اللي يدفع أكتر يتخلص منه', () => {
  let s = withHerds([['rat'], ['rat'], []], [card('animal', 'cat')]);
  const a50 = s.players[0].money.find(m => m.v === 50).id;
  const b10 = s.players[1].money.find(m => m.v === 10).id;
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'rat', money: [a50] });
  s = reduce(s, { type: 'tradeCounter', by: 'b', money: [b10] });
  s = reduce(s, { type: 'tradeShow', by: 'a' });
  assert.equal(s.players[0].herd.length, 0);
  assert.equal(s.players[1].herd.length, 2);
});

test('الحساب: مجموع × عدد الطقوم، والسلالة، والفيران، والفلوس', () => {
  const s = game([]);
  const p = s.players[0];
  p.herd = [...Array(4)].map(() => card('animal', 'sheep'))
    .concat([...Array(4)].map(() => card('animal', 'pig')), [...Array(4)].map(() => card('animal', 'rooster')));
  p.money = [];
  assert.equal(scorePlayer(s, p).total, (250 + 650 + 10) * 3);
  p.herd.push(card('pedigree', 'pig'), card('pedigree', 'cow'));
  assert.equal(scorePlayer(s, p).total, (250 + 650 + 250 + 10) * 3 + 250);
  p.herd.push(...[...Array(4)].map(() => card('rat', 'rat')));
  const r = scorePlayer(s, p);
  assert.equal(r.ratPenalty, 'rooster');
  assert.equal(r.total, (250 + 650 + 250) * 2 + 250);
  p.money = [{ id: 'x', v: 70 }];
  assert.equal(scorePlayer(s, p).total, r.total + 70);
});

test('اللاعب ما يشوفش فلوس غيره', () => {
  const v = viewFor(game(), 'a');
  assert.ok(v.players[0].money.length);
  assert.equal(v.players[1].money, null);
  assert.equal(v.players[1].moneyCount, 7);
  assert.equal(v.deck, null);
});

test('40 جيم عشوائي كامل بيخلصوا من غير أخطاء', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const six = [...players, { id: 'd', name: 'د' }, { id: 'e', name: 'ه' }, { id: 'f', name: 'و' }];
    let s = newGame({ players: six.slice(0, 3 + (seed % 4)), seed });
    let r = seed * 7919, guard = 0;
    const rand = () => ((r = (r * 1103515245 + 12345) >>> 0) / 2 ** 32);
    while (s.phase.type !== 'over') {
      if (++guard > 20000) assert.fail('الجيم ما خلصش');
      s = randomMove(s, rand);
    }
    assert.ok(s.winnerIds.length);
  }
});

function randomMove(s, rand) {
  const ph = s.phase, cur = s.players[s.turn];
  const P = id => s.players.find(p => p.id === id);
  const any = arr => arr[Math.floor(rand() * arr.length)];
  switch (ph.type) {
    case 'turn': case 'retrade': {
      const pairs = tradeablePairs(s, cur.id).filter(x => ph.type === 'turn' || (x.target === ph.target && x.animal === ph.animal));
      if (s.deck.length && (ph.type === 'turn') && (rand() < 0.7 || !pairs.length)) return reduce(s, { type: 'reveal', by: cur.id });
      const t = any(pairs);
      return reduce(s, { type: 'trade', by: cur.id, ...t, money: cur.money.filter(() => rand() < 0.4).map(m => m.id) });
    }
    case 'auction': {
      const bidders = s.players.filter(p => p.id !== ph.auctioneer && !(ph.banned || []).includes(p.id));
      if (rand() < 0.5 && bidders.length) {
        const b = any(bidders);
        return reduce(s, { type: 'bid', by: b.id, amount: ph.bid + (ph.mode === 'value' ? 10 * (1 + Math.floor(rand() * 5)) : 1) });
      }
      return reduce(s, { type: 'call', by: ph.auctioneer });
    }
    case 'settle': {
      const a = P(ph.auctioneer);
      const can = ph.mode === 'count' ? a.money.length >= ph.bid : total(a) >= ph.bid;
      return reduce(s, { type: 'settle', by: ph.auctioneer, buyBack: can && rand() < 0.3 });
    }
    case 'pay': {
      const p = P(ph.buyer);
      const sorted = p.money.slice().sort((a, b) => b.v - a.v);
      if (ph.mode === 'count') return reduce(s, sorted.length >= ph.bid ? { type: 'pay', by: p.id, money: sorted.slice(-ph.bid).map(m => m.id) } : { type: 'pay', by: p.id, cannot: true });
      const pick = []; let t = 0;
      for (const m of sorted) { if (t >= ph.bid) break; pick.push(m.id); t += m.v; }
      return reduce(s, t >= ph.bid ? { type: 'pay', by: p.id, money: pick } : { type: 'pay', by: p.id, cannot: true });
    }
    case 'rat': {
      const who = P(ph.order[ph.pos % ph.order.length]);
      if (!who.money.length || rand() < 0.3) return reduce(s, { type: 'ratTake', by: who.id });
      return reduce(s, { type: 'ratPass', by: who.id, money: any(who.money).id });
    }
    case 'trade': {
      const me = P(ph.actor);
      const some = me.money.filter(() => rand() < 0.4).map(m => m.id);
      if (!ph.counter) {
        if (ph.from && rand() < 0.1 && ph.round === 1) return reduce(s, { type: 'tradeCancel', by: ph.from });
        if (rand() < 0.4 || !me.money.length) return reduce(s, { type: 'tradeAccept', by: me.id });
        return reduce(s, { type: 'tradeCounter', by: me.id, money: some.length ? some : [me.money[0].id] });
      }
      if (!some.length || rand() < 0.5) return reduce(s, { type: 'tradeShow', by: me.id });
      return reduce(s, { type: 'tradeCounter', by: me.id, money: some });
    }
  }
  throw new Error('phase ' + ph.type);
}

test('اللي بيتبعت للاعب فيه آخر السجل بس، من غير ما طوله أو ترتيبه يتغير', () => {
  const s = game();
  const old = (t, extra) => ({ n: 0, t, ...extra });
  s.log = [
    old('reveal'),
    old('tradeReveal', { from: 'a', target: 'b', a: 10, b: 20, ao: [10], bo: [20] }),
    ...Array.from({ length: 40 }, () => old('bid', { by: 'b', amount: 10 })),
    old('sold', { to: 'b', from: 'c', paid: [10] }),
    ...Array.from({ length: 20 }, () => old('bid', { by: 'b', amount: 10 })),
  ];
  const mine = viewFor(s, 'a').log, other = viewFor(s, 'c').log;
  assert.equal(mine.length, s.log.length);
  assert.equal(mine[1].ao[0], 10); // مقايضتك تفضل
  assert.deepEqual(other[1], {}); // مقايضة غيرك القديمة تتشال
  assert.deepEqual(other[0], {});
  assert.equal(other[42].t, 'sold'); // آخر حاجة مهمة وكل اللي بعدها
  assert.equal(other.at(-1).t, 'bid');
  assert.equal(s.log[0].t, 'reveal'); // الحالة الأصلية ما اتلمستش
});

test('لاعب من غير ورق فلوس والكوتشينة خلصت: يقدر يبعت عرض فاضي والجيم يكمل', () => {
  let s = game([]);
  s.players[0].money = [];
  for (const p of s.players.slice(0, 2)) p.herd.push(card('animal', 'cow'));
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'cow', money: [] });
  assert.equal(s.phase.type, 'trade');
  s = reduce(s, { type: 'tradeAccept', by: 'b' });
  assert.equal(s.players[0].herd.length, 2);
});

test('اللي معاه يكفي ما ينفعش يقول مش معايا، واللي ما معهوش بيفضلوا ممنوعين على نفس الكارت', () => {
  let s = game([card('animal', 'cow'), card('animal', 'cat')], { rats: false, pedigree: false });
  const sell = (who, amount) => {
    s = reduce(s, { type: 'bid', by: who, amount });
    for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
    s = reduce(s, { type: 'settle', by: 'a', buyBack: false });
  };
  s = reduce(s, { type: 'reveal', by: 'a' });
  sell('b', 10);
  assert.throws(() => reduce(s, { type: 'pay', by: 'b', cannot: true }), RuleError);
  s = game([card('animal', 'cow'), card('animal', 'cat')], { rats: false, pedigree: false });
  s = reduce(s, { type: 'reveal', by: 'a' });
  sell('b', 500); s = reduce(s, { type: 'pay', by: 'b', cannot: true });
  sell('c', 500); s = reduce(s, { type: 'pay', by: 'c', cannot: true });
  assert.deepEqual(s.phase.banned, ['b', 'c']);
  assert.throws(() => reduce(s, { type: 'bid', by: 'b', amount: 10 }), RuleError);
});

test('المقايضة: الدور بيروح ويرجع لحد ما حد يكشف', () => {
  let s = withHerds([['goat'], ['goat'], []], [card('animal', 'cat')]);
  const id = (who, v, k = 0) => s.players[who].money.filter(m => m.v === v)[k].id;
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'goat', money: [id(0, 20)] });
  assert.throws(() => reduce(s, { type: 'tradeShow', by: 'b' }), RuleError); // مفيش ورق قصاده لسه
  s = reduce(s, { type: 'tradeCounter', by: 'b', money: [id(1, 50)] });
  assert.equal(s.phase.type, 'trade'); // ما اتكشفش
  assert.equal(s.phase.actor, 'a');
  assert.throws(() => reduce(s, { type: 'tradeCancel', by: 'a' }), RuleError);
  assert.throws(() => reduce(s, { type: 'tradeAccept', by: 'b' }), RuleError);
  assert.throws(() => reduce(s, { type: 'tradeShow', by: 'b' }), RuleError); // مش دوره
  s = reduce(s, { type: 'tradeCounter', by: 'a', money: [id(0, 50)] });
  assert.equal(s.phase.actor, 'b');
  const va = viewFor(s, 'a').phase, vb = viewFor(s, 'b').phase, vc = viewFor(s, 'c').phase;
  assert.deepEqual([va.offerCount, va.counterCount, va.counter], [2, 1, null]);
  assert.deepEqual([vb.offer, vb.counter.length], [null, 1]);
  assert.deepEqual([vc.offer, vc.counter], [null, null]);
  s = reduce(s, { type: 'tradeShow', by: 'b' }); // 70 ضد 50
  assert.equal(s.players[0].herd.length, 2);
  assert.equal(total(s.players[0]), 100 - 70 + 50);
  assert.equal(total(s.players[1]), 100 - 50 + 70);
});

test('إلغاء المقايضة قبل ما التاني يحط: الورق يرجع والدور يفضل معاك', () => {
  let s = withHerds([['goat'], ['goat'], []], [card('animal', 'cat')]);
  s = reduce(s, { type: 'trade', by: 'a', target: 'b', animal: 'goat', money: [s.players[0].money.at(-1).id] });
  assert.throws(() => reduce(s, { type: 'tradeCancel', by: 'b' }), RuleError);
  s = reduce(s, { type: 'tradeCancel', by: 'a' });
  assert.equal(s.phase.type, 'turn');
  assert.equal(s.turn, 0);
  assert.equal(total(s.players[0]), 100);
  s = reduce(s, { type: 'reveal', by: 'a' });
  assert.equal(s.phase.type, 'auction');
});

test('مدير المزاد اللي معهوش السعر ما يقدرش ياخد الكارت، يبيع بس', () => {
  let s = game([card('animal', 'cow'), card('animal', 'cat')], { rats: false, pedigree: false });
  s = reduce(s, { type: 'reveal', by: 'a' });
  s = reduce(s, { type: 'bid', by: 'b', amount: 110 });
  for (let i = 0; i < 3; i++) s = reduce(s, { type: 'call', by: 'a' });
  assert.throws(() => reduce(s, { type: 'settle', by: 'a', buyBack: true }), RuleError);
  s = reduce(s, { type: 'settle', by: 'a', buyBack: false });
  assert.equal(s.phase.type, 'pay');
});

test('كل جيم الورق بيتخلط من جديد، وأي كارت ممكن يطلع في الأول', () => {
  const deal = () => newGame({ players }).deck.map(c => c.uid);
  const orders = new Set(Array.from({ length: 200 }, () => deal().join()));
  assert.equal(orders.size, 200);
  const first = new Set(Array.from({ length: 3000 }, () => deal()[0]));
  assert.equal(first.size, 54);
  assert.deepEqual(deal().sort((a, b) => a - b), Array.from({ length: 54 }, (_, i) => i + 1));
});
