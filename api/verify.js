import { json, CORS, ADMIN_KEY } from './_db.js';

let fails = 0, lockUntil = 0;

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '只支持 POST' }, 405);
  if (Date.now() < lockUntil) return json({ ok: false, error: '尝试过于频繁，请30秒后再试' }, 429);
  try {
    const body = await req.json();
    if (body.devKey === ADMIN_KEY) { fails = 0; return json({ ok: true }); }
    fails++;
    if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; }
    return json({ ok: false, error: '密码错误' }, 403);
  } catch (e) {
    return json({ ok: false, error: '请求格式错误' }, 400);
  }
};
