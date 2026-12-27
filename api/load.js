// ============================================================
// api/load.js —— 云存档读取接口（ESM 写法）
// 用法：前端 GET /.netlify/functions/load?playerId=xxx
// 有档返回 { found: true,  data: {...} }
// 无档返回 { found: false, data: null }
// ============================================================
import pg from 'pg';
const { Pool } = pg;

let pool = null;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },   // Aiven 必须 SSL
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000
    });
  }
  return pool;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' }
  });
}

export default async (req) => {

  // OPTIONS 预检（GET 一般不触发预检，但加上无害，双保险）
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (req.method !== 'GET') {
    return json({ found: false, data: null, error: '本接口只支持 GET' }, 405);
  }

  if (!process.env.DATABASE_URL) {
    return json({ found: false, data: null, error: '服务器未配置 DATABASE_URL' }, 500);
  }

  try {
    // 从 URL 里取 ?playerId=xxx
    const url = new URL(req.url);
    const playerId = url.searchParams.get('playerId');

    if (!playerId) {
      return json({ found: false, data: null, error: '缺少 playerId 参数' }, 400);
    }

    // 查这个玩家的存档（最多取一条，player_id 是主键本来就唯一）
    const { rows } = await getPool().query(
      'SELECT data, updated_at FROM saves WHERE player_id = $1 LIMIT 1',
      [playerId]
    );

    // 没有存档：新玩家第一次来
    if (rows.length === 0) {
      return json({ found: false, data: null });
    }

    // 有存档：data 字段是 JSONB，pg 库会自动转回 JS 对象
    return json({
      found: true,
      data: rows[0].data,
      updatedAt: rows[0].updated_at   // ISO 时间字符串，前端可显示"上次存档时间"
    });

  } catch (err) {
    console.error('[load] 出错:', err);
    return json({ found: false, data: null, error: '服务器内部错误' }, 500);
  }
};
