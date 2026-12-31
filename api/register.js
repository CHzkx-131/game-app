// api/register.js — 注册（连接池统一走 _db.js，SSL 已修复）
import { getPool, json, CORS, hashPw, ensureTables } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  try {
    if (req.method !== 'POST') {
      return json({ ok: false, error: '只支持 POST' }, 405);
    }

    const body = await req.json().catch(() => ({}));
    const id = String(body.username || body.id || body.player_id || '').trim();
    const pw = String(body.password || body.pw || body.pass || '');

    if (!id || !pw) {
      return json({ ok: false, error: '账号和密码不能为空' }, 400);
    }

    const pool = getPool();
    await ensureTables(pool);

    // 检查账号是否已被占用
    const exists = await pool.query(
      'SELECT 1 FROM players WHERE player_id = $1', [id]
    );
    if (exists.rows.length > 0) {
      return json({ ok: false, error: '该账号已被注册' }, 409);
    }

    await pool.query(
      'INSERT INTO players (player_id, pass_hash) VALUES ($1, $2)',
      [id, hashPw(id, pw)]
    );

    return json({ ok: true });
  } catch (err) {
    console.error('[register]', err);
    // 把真实报错带回前端，方便排查
    return json({
      ok: false,
      error: '服务器内部错误：' + (err && err.message ? err.message : String(err))
    }, 500);
  }
};
