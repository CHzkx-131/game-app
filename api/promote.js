import { getPool, json, CORS, checkUser, ensureTables, ADMIN_KEY } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '只支持 POST' }, 405);
  if (!process.env.DATABASE_URL) return json({ ok: false, error: '服务器未配置数据库' }, 500);
  try {
    const body = await req.json();
    if (body.devKey !== ADMIN_KEY) return json({ ok: false, error: '开发者密钥错误' }, 403);
    const id = body.playerId, pw = body.password;
    if (!id || !pw) return json({ ok: false, error: '缺少账号或密码' });
    const p = getPool();
    await ensureTables(p);
    const err = await checkUser(p, id, pw);
    if (err) return json({ ok: false, error: err });
    await p.query('UPDATE players SET is_dev = TRUE WHERE player_id = $1', [id]);
    console.log('[promote]', id, '已封为开发者');
    return json({ ok: true });
  } catch (err) {
    console.error('[promote]', err);
    return json({ ok: false, error: '服务器内部错误' }, 500);
  }
};
