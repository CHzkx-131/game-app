import pg from 'pg';
import crypto from 'crypto';
const { Pool } = pg;

let pool = null;
export function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000
    });
  }
  return pool;
}

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: { ...CORS, 'Content-Type': 'application/json' }
  });
}

export function hashPw(id, pw) {
  return crypto.createHash('sha256').update(id + '|' + pw + '|nv2024').digest('hex');
}

// ⚙️ 站长通道密码——只存在后端，前端源码里搜不到 ⚙️
export const ADMIN_KEY = 'hdzkey';

export async function ensureTables(p) {
  await p.query(`CREATE TABLE IF NOT EXISTS players (
    player_id TEXT PRIMARY KEY,
    pass_hash TEXT NOT NULL,
    is_dev BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await p.query(`CREATE TABLE IF NOT EXISTS saves (
    player_id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    size INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await p.query(`ALTER TABLE players ADD COLUMN IF NOT EXISTS is_dev BOOLEAN NOT NULL DEFAULT FALSE`);
  await p.query(`ALTER TABLE saves ADD COLUMN IF NOT EXISTS size INT NOT NULL DEFAULT 0`);
}

export async function checkUser(p, id, pw) {
  const { rows } = await p.query('SELECT pass_hash FROM players WHERE player_id = $1', [id]);
  if (rows.length === 0) return '账号不存在，请先注册';
  if (rows[0].pass_hash !== hashPw(id, pw)) return '密码错误';
  return null;
}
