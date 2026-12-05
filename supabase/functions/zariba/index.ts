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
type Room = { code: string; host: string; status: string; options: Record<string, boolean>; players: Player[]; game_id: string | null };

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LETTERS[b % LETTERS.length]).join('');
const cleanOptions = (o: Record<string, unknown> = {}) =>
  Object.fromEntries(Object.keys(DEFAULT_OPTIONS).map(k => [k, k in o ? !!o[k] : (DEFAULT_OPTIONS as Record<string, boolean>)[k]]));

async function getRoom(code: string): Promise<Room> {
  const { data } = await db.from('rooms').select('*').eq('code', String(code).toUpperCase()).maybeSingle();
  return data ?? oops('الأوضة دي مش موجودة');
}
async function saveRoom(code: string, patch: Partial<Room>) {
  const { error } = await db.from('rooms').update({ ...patch, updated_at: new Date().toISOString() }).eq('code', code);
  if (error) throw error;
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
    const room = await getRoom(code);
    if (room.players.some(p => p.id === me.id)) return room;
    if (room.status !== 'lobby') oops('الجيم بدأ من غيرك');
    if (room.players.length >= 6) oops('الأوضة مليانة (6 لاعبين)');
    await saveRoom(room.code, { players: [...room.players, me] });
    return getRoom(room.code);
  },

  async leaveRoom(me, { code }) {
    const room = await getRoom(code);
    if (room.status === 'playing') oops('مينفعش تخرج والجيم شغال');
    const players = room.players.filter(p => p.id !== me.id);
    if (!players.length) { await db.from('rooms').delete().eq('code', room.code); return {}; }
    await saveRoom(room.code, { players, host: room.host === me.id ? players[0].id : room.host });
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
    const state = newGame({ players: room.players, options: room.options, seed });
    const { data: game, error } = await db.from('games').insert({
      room_code: room.code, player_ids: room.players.map(p => p.id), players: room.players, options: state.options, state, seq: state.seq,
    }).select('id').single();
    if (error) throw error;
    await writeViews(game.id, state);
    await saveRoom(room.code, { status: 'playing', game_id: game.id });
    return { gameId: game.id };
  },

  async act(me, { gameId, action }, early) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data: g } = await (attempt === 0 && early ? early : readGame(gameId));
      if (!g) oops('الجيم مش موجود');
      if (!g.player_ids.includes(me.id)) oops('إنت مش في الجيم ده');
      if (g.ended_at) oops('الجيم خلص');
      let next;
      try { next = reduce(g.state, { ...action, by: me.id }); } catch (e) { oops((e as Error).message); }
      const over = next.phase.type === 'over';
      const patch: Record<string, unknown> = { state: next, seq: next.seq };
      if (over) Object.assign(patch, { ended_at: new Date().toISOString(), winner_ids: next.winnerIds, scores: next.phase.scores });
      const { data: saved } = await db.from('games').update(patch).eq('id', gameId).eq('seq', g.seq).select('id');
      if (!saved?.length) continue; // حد تاني لعب في نفس اللحظة: نعيد على الحالة الجديدة
      await Promise.all([writeViews(gameId, next), over ? saveRoom(g.room_code, { status: 'done' }) : null]);
      return { seq: next.seq, view: viewFor(next, me.id) };
    }
    oops('الترابيزة زحمة، جرّب تاني');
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
