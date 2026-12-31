// api/_db.js — 数据库连接与公共工具（所有云函数共用）
import pg from 'pg';
import crypto from 'crypto';

// 跨域头
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

// 开发者密钥（游戏里输入"开发者密钥"时要和这里一致）
export const ADMIN_KEY = process.env.ADMIN_KEY || 'ZKX-DEV-2024';

// 统一 JSON 响应
export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS }
  });
}

// 全局唯一的连接池
let pool;
export function getPool() {
  if (!pool) {
    // ① 去掉连接串末尾的 sslmode=require
    //    新版 pg 把它当成"必须完整验证证书"，而 Aiven 是自签名证书，必死
    const u = new URL(process.env.DATABASE_URL);
    u.searchParams.delete('sslmode');

    pool = new pg.Pool({
      connectionString: u.toString(),
      ssl: { rejectUnauthorized: false }   // ② 关闭证书核验，数据依然全程加密
    });
  }
  return pool;
}

// 密码哈希：账号作盐，SHA-256
export function hashPw(id, pw) {
  return crypto.createHash('sha256').update(id + ':' + pw).digest('hex');
}

// 首次运行自动建表
export async function ensureTables(p) {
  await p.query(`
    CREATE TABLE IF NOT EXISTS players (
      player_id  TEXT PRIMARY KEY,
      pass_hash  TEXT NOT NULL,
      is_dev     BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS saves (
      player_id  TEXT PRIMARY KEY REFERENCES players(player_id) ON DELETE CASCADE,
      data       JSONB NOT NULL,
      size       INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

// 校验账号密码：正确返回 null，否则返回中文提示
export async function checkUser(p, id, pw) {
  const { rows } = await p.query(
    'SELECT pass_hash FROM players WHERE player_id = $1', [id]
  );
  if (rows.length === 0) return '账号不存在';
  if (rows[0].pass_hash !== hashPw(id, pw)) return '密码错误';
  return null;
}
