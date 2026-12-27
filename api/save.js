// ============================================================
// api/save.js —— 云存档写入接口（ESM 写法）
// 用法：前端 POST { playerId, data } 到 /.netlify/functions/save
// ============================================================
import pg from 'pg';
const { Pool } = pg;

// ---------- 数据库连接池 ----------
// 用模块级变量缓存连接池：Netlify 的函数容器是"温"的，
// 第二次请求进来时直接复用连接，不用重新连数据库（快很多）
let pool = null;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,  // 连接串从 Netlify 环境变量读，绝不写死在代码里
      ssl: { rejectUnauthorized: false },           // ★ Aiven 托管数据库必须开 SSL，这句不能少
      max: 3,                                       // 最多 3 个连接——serverless 环境省着用，Aiven 免费版连接数有限
      idleTimeoutMillis: 10000,                     // 空闲连接 10 秒后自动断开
      connectionTimeoutMillis: 8000                 // 连不上 8 秒就报错，不干等
    });
  }
  return pool;
}

// ---------- CORS 响应头 ----------
// 你的游戏在 GitHub Pages（域名A），后端在 Netlify（域名B），
// 跨域请求必须带上这些头，浏览器才放行
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

// 统一返回 JSON 的小工具
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' }
  });
}

// ---------- 主函数 ----------
export default async (req) => {

  // ★ 处理 OPTIONS 预检请求：
  // 浏览器发跨域 POST（带 Content-Type: application/json 头）之前，
  // 会先偷偷发一个 OPTIONS 请求"问路"：我能不能 POST？
  // 这里必须回答"能"，否则真正的 POST 永远发不出来——这是新手最容易踩的坑
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  // 只接受 POST
  if (req.method !== 'POST') {
    return json({ ok: false, error: '本接口只支持 POST' }, 405);
  }

  // 没配 DATABASE_URL 直接报清楚错误，方便排查
  if (!process.env.DATABASE_URL) {
    return json({ ok: false, error: '服务器未配置 DATABASE_URL 环境变量' }, 500);
  }

  try {
    // 读取请求体 JSON：{ playerId: '玩家唯一ID', data: {游戏状态任意对象} }
    const body = await req.json();
    const playerId = body.playerId;
    const data = body.data;

    // ---- 基本校验（防御乱传的请求）----
    if (!playerId || typeof playerId !== 'string' || playerId.length > 64) {
      return json({ ok: false, error: 'playerId 缺失或格式不对' }, 400);
    }
    if (data === undefined || data === null || typeof data !== 'object') {
      return json({ ok: false, error: 'data 缺失或不是对象' }, 400);
    }
    // 序列化成 JSON 字符串存库，顺便检查大小（512KB 上限，防滥用）
    const payload = JSON.stringify(data);
    if (payload.length > 512 * 1024) {
      return json({ ok: false, error: '存档超过 512KB，拒绝保存' }, 413);
    }

    // ---- 核心一句：INSERT ... ON CONFLICT DO UPDATE ----
    // 语义：这个玩家没存过 → 插入新行；
    //       存过 → 覆盖 data 和 updated_at（"最后写入获胜"）
    const sql = `
      INSERT INTO saves (player_id, data, updated_at)
      VALUES ($1, $2::jsonb, NOW())
      ON CONFLICT (player_id)
      DO UPDATE SET data = $2::jsonb, updated_at = NOW()
    `;
    await getPool().query(sql, [playerId, payload]);

    return json({ ok: true });

  } catch (err) {
    // 出错打印到 Netlify 日志（后台 Functions 页能看），给前端返回笼统错误
    console.error('[save] 出错:', err);
    return json({ ok: false, error: '服务器内部错误' }, 500);
  }
};
