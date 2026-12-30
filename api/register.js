import { getPool, json, CORS, hashPw, ensureTables } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '只支持 POST' }, 405);
  if (!process.env.DATABASE_URL) return json({ ok: false, error: '服务器未配置数据库' }, 500);
  try {
    const body = await req.json();
    const id = body.playerId, pw = body.password;
    if (!id || !/^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/.test(id)) return json({ ok: false, error: '昵称需2-16位（中英文/数字/下划线）' });
    if (!pw || !/^\d{4,12}$/.test(pw)) return json({ ok: false, error: '密码需为4-12位纯数字' });
    const p = getPool();
    await ensureTables(p);
    const ex = await p.query('SELECT 1 FROM players WHERE player_id = $1', [id]);
    if (ex.rows.length) return json({ ok: false, error: '该昵称已被注册' });
    await p.query('INSERT INTO players (player_id, pass_hash) VALUES ($1, $2)', [id, hashPw(id, pw)]);
    return json({ ok: true });
  } catch (err) {
    console.error('[register]', err);
    return json({ ok: false, error: '服务器内部错误' }, 500);
  }
};
