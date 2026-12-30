import { getPool, json, CORS, checkUser, ensureTables } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '只支持 POST' }, 405);
  if (!process.env.DATABASE_URL) return json({ ok: false, error: '服务器未配置数据库' }, 500);
  try {
    const body = await req.json();
    const id = body.playerId, pw = body.password;
    if (!id || !pw) return json({ ok: false, error: '缺少昵称或密码' });
    const p = getPool();
    await ensureTables(p);
    const err = await checkUser(p, id, pw);
    if (err) return json({ ok: false, error: err });
    const { rows } = await p.query('SELECT is_dev FROM players WHERE player_id = $1', [id]);
    return json({ ok: true, isDev: !!(rows[0] && rows[0].is_dev) });
  } catch (err) {
    console.error('[login]', err);
    return json({ ok: false, error: '服务器内部错误' }, 500);
  }
};
