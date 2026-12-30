import { getPool, json, CORS, checkUser, ensureTables } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ found: false, data: null, error: '只支持 POST' }, 405);
  if (!process.env.DATABASE_URL) return json({ found: false, data: null, error: '服务器未配置数据库' }, 500);
  try {
    const body = await req.json();
    const id = body.playerId, pw = body.password;
    if (!id || !pw) return json({ found: false, data: null, error: '缺少账号或密码' });
    const p = getPool();
    await ensureTables(p);
    const err = await checkUser(p, id, pw);
    if (err) return json({ found: false, data: null, error: err });
    const { rows } = await p.query('SELECT data FROM saves WHERE player_id = $1', [id]);
    if (rows.length === 0) return json({ found: false, data: null });
    return json({ found: true, data: rows[0].data });
  } catch (err) {
    console.error('[load]', err);
    return json({ found: false, data: null, error: '服务器内部错误' }, 500);
  }
};
