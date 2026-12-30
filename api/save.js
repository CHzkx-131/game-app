import { getPool, json, CORS, checkUser, ensureTables } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '只支持 POST' }, 405);
  if (!process.env.DATABASE_URL) return json({ ok: false, error: '服务器未配置数据库' }, 500);
  try {
    const body = await req.json();
    const id = body.playerId, pw = body.password, data = body.data;
    if (!id || !pw) return json({ ok: false, error: '缺少账号或密码' });
    if (data === undefined || data === null || typeof data !== 'object') return json({ ok: false, error: 'data 缺失' });
    const payload = JSON.stringify(data);
    if (payload.length > 64 * 1024) return json({ ok: false, error: '存档超过64KB，拒绝保存' }, 413);
    const p = getPool();
    await ensureTables(p);
    const err = await checkUser(p, id, pw);
    if (err) return json({ ok: false, error: err });
    await p.query(`INSERT INTO saves (player_id, data, size, updated_at) VALUES ($1, $2::jsonb, $3, NOW())
      ON CONFLICT (player_id) DO UPDATE SET data = $2::jsonb, size = $3, updated_at = NOW()`,
      [id, payload, payload.length]);
    return json({ ok: true, size: payload.length });
  } catch (err) {
    console.error('[save]', err);
    return json({ ok: false, error: '服务器内部错误' }, 500);
  }
};
