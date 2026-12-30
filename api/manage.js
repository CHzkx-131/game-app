import { getPool, json, CORS, ADMIN_KEY } from './_db.js';

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '只支持 POST' }, 405);
  if (!process.env.DATABASE_URL) return json({ ok: false, error: '服务器未配置数据库' }, 500);
  try {
    const body = await req.json();
    if (body.devKey !== ADMIN_KEY) return json({ ok: false, error: '管理密钥错误' }, 403);
    const p = getPool(), a = body.action;
    if (a === 'stats') {
      const s = await p.query('SELECT COUNT(*)::int AS n, COALESCE(SUM(size),0)::bigint AS b FROM saves');
      const d = await p.query('SELECT pg_size_pretty(pg_database_size(current_database())) AS s');
      return json({ ok: true, count: s.rows[0].n, saveBytes: Number(s.rows[0].b), dbSize: d.rows[0].s });
    }
    if (a === 'list') {
      const r = await p.query('SELECT player_id, size, updated_at FROM saves ORDER BY updated_at DESC LIMIT 100');
      return json({ ok: true, list: r.rows.map(x => ({ id: x.player_id, size: x.size || 0, at: x.updated_at })) });
    }
    if (a === 'delete') {
      if (!body.target) return json({ ok: false, error: '缺少存档ID' });
      const r = await p.query('DELETE FROM saves WHERE player_id = $1', [body.target]);
      return json({ ok: true, deleted: r.rowCount });
    }
    if (a === 'purge') {
      const r = await p.query("DELETE FROM saves WHERE updated_at < NOW() - INTERVAL '30 days'");
      return json({ ok: true, deleted: r.rowCount });
    }
    return json({ ok: false, error: '未知操作' }, 400);
  } catch (err) {
    console.error('[manage]', err);
    return json({ ok: false, error: '服务器内部错误' }, 500);
  }
};
