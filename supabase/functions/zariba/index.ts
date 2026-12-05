// زريبه: دالة السيرفر. هي بس اللي بتكتب في الداتابيز، وبتشغّل نفس محرك القوانين بتاع المتصفح.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { newGame, reduce, viewFor, DEFAULT_OPTIONS } from '../_shared/engine.js';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

class Oops extends Error {}
const oops = (m: string): never => { throw new Oops(m); };
type Player = { id: string; name: string };
type Room = { code: string; host: string; status: string; options: Record<string, boolean>; players: Player[]; game_id: string | null; updated_at: string };
// الجيم اللي مفيهوش ولا حركة المدة دي ينفع أي لاعب فيه يقفله
const IDLE_MS = 3 * 60 * 1000;

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LETTERS[b % LETTERS.length]).join('');
const cleanOptions = (o: Record<string, unknown> = {}) =>
  Object.fromEntries(Object.keys(DEFAULT_OPTIONS).map(k => [k, k in o ? !!o[k] : (DEFAULT_OPTIONS as Record<string, boolean>)[k]]));

async function getRoom(code: string): Promise<Room> {
  const { data } = await db.from('rooms').select('*').eq('code', String(code).toUpperCase()).maybeSingle();
  return data ?? oops('الأوضة دي مش موجودة');
}
const stamp = (patch: Partial<Room>) => ({ ...patch, updated_at: new Date().toISOString() });
async function saveRoom(code: string, patch: Partial<Room>) {
  const { error } = await db.from('rooms').update(stamp(patch)).eq('code', code);
  if (error) throw error;
}
// بيحفظ بس لو محدش عدّل الأوضة من ساعة ما قريناها
async function saveIfSame(room: Room, patch: Partial<Room>): Promise<Room | null> {
  const { data, error } = await db.from('rooms').update(stamp(patch)).eq('code', room.code).eq('updated_at', room.updated_at).select('*');
  if (error) throw error;
  return data?.[0] ?? null;
}
// تعديل آمن: لو اتنين عدّلوا في نفس اللحظة (دخلوا مع بعض) اللي اتأخر يقرا من جديد ويعيد
async function editRoom(code: string, change: (room: Room) => Partial<Room> | null): Promise<Room> {
  for (let i = 0; i < 8; i++) {
    const room = await getRoom(code);
    const patch = change(room);
    if (!patch) return room;
    const saved = await saveIfSame(room, patch);
    if (saved) return saved;
  }
  return oops('الأوضة زحمة، جرّب تاني');
}
// قراءة الجيم: الأعمدة اللي الحركة محتاجاها بس
const readGame = (gameId: string) =>
  db.from('games').select('state,seq,player_ids,ended_at,room_code').eq('id', gameId).maybeSingle();

async function writeViews(gameId: string, state: any) {
  const rows = state.players.map((p: Player) => ({ game_id: gameId, user_id: p.id, view: viewFor(state, p.id), seq: state.seq }));
  const { error } = await db.from('game_views').upsert(rows);
  if (error) throw error;
}

const ops: Record<string, (me: Player, body: any, early?: any) => Promise<unknown>> = {
  async createRoom(me, { options }) {
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      const { error } = await db.from('rooms').insert({ code, host: me.id, players: [me], options: cleanOptions(options) });
      if (!error) return { code };
    }
    oops('جرّب تاني');
  },

  async joinRoom(me, { code }) {
    return editRoom(code, room => {
      if (room.players.some(p => p.id === me.id)) return null;
      if (room.status === 'playing') oops('الجيم بدأ من غيرك');
      if (room.players.length >= 6) oops('الأوضة مليانة (6 لاعبين)');
      return { players: [...room.players, me], ...(room.players.length ? {} : { host: me.id }) };
    });
  },

  async leaveRoom(me, { code }) {
    const room = await editRoom(code, room => {
      if (room.status === 'playing') oops('مينفعش تخرج والجيم شغال');
      const players = room.players.filter(p => p.id !== me.id);
      return { players, host: room.host === me.id ? players[0]?.id ?? me.id : room.host };
    });
    if (!room.players.length) await db.from('rooms').delete().eq('code', room.code).eq('updated_at', room.updated_at);
    return {};
  },

  // صاحب الأوضة يشيل لاعب مش موجود قبل ما يبدأ
  async kick(me, { code, playerId }) {
    await editRoom(code, room => {
      if (room.host !== me.id) oops('صاحب الأوضة بس');
      if (room.status === 'playing') oops('الجيم شغال');
      if (playerId === me.id) oops('مينفعش تشيل نفسك');
      return { players: room.players.filter(p => p.id !== playerId) };
    });
    return {};
  },

  async setOptions(me, { code, options }) {
    const room = await getRoom(code);
    if (room.host !== me.id) oops('صاحب الأوضة بس');
    if (room.status === 'playing') oops('الجيم شغال');
    await saveRoom(room.code, { options: cleanOptions(options) });
    return {};
  },

  async start(me, { code }) {
    const room = await getRoom(code);
    if (room.host !== me.id) oops('صاحب الأوضة بس اللي يبدأ');
    if (room.status === 'playing') oops('الجيم شغال فعلًا');
    if (room.players.length < 3) oops('محتاجين 3 لاعبين على الأقل');
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const state = { ...newGame({ players: room.players, options: room.options, seed }), at: Date.now() };
    const { data: game, error } = await db.from('games').insert({
      room_code: room.code, player_ids: room.players.map(p => p.id), players: room.players, options: state.options, state, seq: state.seq,
    }).select('id').single();
    if (error) throw error;
    await writeViews(game.id, state);
    if (!(await saveIfSame(room, { status: 'playing', game_id: game.id }))) {
      await db.from('games').delete().eq('id', game.id);
      oops('حد دخل أو خرج دلوقتي، دوس ابدأ تاني');
    }
    return { gameId: game.id };
  },

  async act(me, { gameId, action }, early) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data: g } = await (attempt === 0 && early ? early : readGame(gameId));
      if (!g) oops('الجيم مش موجود');
      if (!g.player_ids.includes(me.id)) oops('إنت مش في الجيم ده');
      if (g.ended_at || g.state.aborted) oops('الجيم خلص');
      let next;
      try { next = reduce(g.state, { ...action, by: me.id }); } catch (e) { oops((e as Error).message); }
      next.at = Date.now(); // وقت آخر حركة
      const over = next.phase.type === 'over';
      // لما الجيم يخلص بنحفظ النتيجة بس، من غير سجل الحركات
      const patch: Record<string, unknown> = { state: over ? { ...next, log: [] } : next, seq: next.seq };
      if (over) Object.assign(patch, { ended_at: new Date().toISOString(), winner_ids: next.winnerIds, scores: next.phase.scores });
      const { data: saved } = await db.from('games').update(patch).eq('id', gameId).eq('seq', g.seq).select('id');
      if (!saved?.length) continue; // حد تاني لعب في نفس اللحظة: نعيد على الحالة الجديدة
      await Promise.all([writeViews(gameId, next), over ? saveRoom(g.room_code, { status: 'done' }) : null]);
      return { seq: next.seq, view: viewFor(next, me.id) };
    }
    oops('الترابيزة زحمة، جرّب تاني');
  },

  // لاعب مشي والجيم واقف: نقفله من غير كسبان ونرجّع الأوضة للانتظار
  async end(me, { gameId }) {
    const { data: g } = await db.from('games').select('state,seq,player_ids,ended_at,room_code,started_at').eq('id', gameId).maybeSingle();
    if (!g) oops('الجيم مش موجود');
    if (!g.player_ids.includes(me.id)) oops('إنت مش في الجيم ده');
    if (g.ended_at || g.state.aborted) oops('الجيم خلص');
    if (Date.now() - (g.state.at ?? Date.parse(g.started_at)) < IDLE_MS) oops('ينفع تقفل الجيم بعد 3 دقايق من غير أي حركة');
    // من غير ended_at: مش بيتحسب في سجل حد
    const state = { ...g.state, aborted: true, seq: g.seq + 1, log: [] };
    const { data: saved } = await db.from('games').update({ state, seq: state.seq }).eq('id', gameId).eq('seq', g.seq).select('id');
    if (!saved?.length) oops('حد لعب دلوقتي، الجيم لسه شغال');
    // اللي قفل الجيم يبقى صاحب الأوضة، عشان يقدر يشيل اللي مشي ويبدأ من جديد
    await editRoom(g.room_code, room => (room.game_id === gameId ? { status: 'lobby', game_id: null, host: me.id } : null));
    return {};
  },
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const body = await req.json().catch(() => null);
  // في الحركة: نقرا الجيم في نفس وقت التحقق من اللاعب. ولا حاجة بتتنفّذ ولا بترجع قبل ما التحقق ينجح
  const early = token && body?.op === 'act' ? Promise.resolve(readGame(body.gameId)).catch(() => ({ data: null })) : null;
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return json({ error: 'سجّل دخول الأول' }, 401);
  try {
    const op = ops[body?.op] ?? oops('طلب مش معروف');
    // الاسم محتاجينه للأوض بس، مش في كل حركة
    let name = '';
    if (body.op === 'createRoom' || body.op === 'joinRoom') {
      const { data: profile } = await db.from('profiles').select('name').eq('id', user.id).single();
      name = profile?.name ?? oops('الحساب ناقص');
    }
    return json(await op({ id: user.id, name }, body, early));
  } catch (e) {
    if (e instanceof Oops) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: 'حصلت مشكلة في السيرفر' }, 500);
  }
});
