// Island life simulator: GitHub sign-in, sessions and activity logging on Cloudflare Workers + D1.

const SESSION_DAYS = 30;
const MAX_EVENTS_PER_REQUEST = 100;
const MAX_EVENT_BYTES = 2048;

// Pages that need a signed-in user. Everything else in /public is open (login page, scripts).
const PROTECTED_PAGES = new Set(['/', '/index.html', '/account', '/account.html']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (path === '/auth/login') return login(request, env, url);
      if (path === '/auth/callback') return callback(request, env, url);
      if (path === '/auth/logout') return logout(request, env, url);
      if (path === '/auth/dev') return devLogin(request, env, url);
      if (path === '/api/config') return json({ devLogin: devAllowed(env, url) });
      if (path.startsWith('/api/')) return api(request, env, url);

      if (path === '/admin' || path === '/admin.html') {
        const user = await currentUser(request, env);
        if (!user) return redirect('/login.html');
        if (!isAdmin(user, env)) return new Response('Not allowed', { status: 403 });
        return asset(env, request, '/admin.html');
      }
      if (PROTECTED_PAGES.has(path)) {
        const user = await currentUser(request, env);
        if (!user) return redirect('/login.html');
        return asset(env, request, path === '/account' ? '/account.html' : path);
      }
      if (path === '/login' ) return redirect('/login.html');
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error(err);
      return json({ error: 'Server error' }, 500);
    }
  },
};

/* ---------------- auth ---------------- */

async function login(request, env, url) {
  if (!env.GITHUB_CLIENT_ID) return new Response('GitHub sign-in is not configured yet. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.', { status: 500 });
  const state = randomToken(16);
  const gh = new URL('https://github.com/login/oauth/authorize');
  gh.searchParams.set('client_id', String(env.GITHUB_CLIENT_ID).trim());
  gh.searchParams.set('redirect_uri', `${url.origin}/auth/callback`);
  gh.searchParams.set('state', state);
  gh.searchParams.set('scope', ''); // public profile only
  gh.searchParams.set('allow_signup', 'true');
  return redirect(gh.toString(), [cookie('oauth_state', state, url, 600)]);
}

async function callback(request, env, url) {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = readCookie(request, 'oauth_state');
  if (!code || !state || !expected || state !== expected) return redirect('/login.html?error=state');

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: String(env.GITHUB_CLIENT_ID || '').trim(),
      client_secret: String(env.GITHUB_CLIENT_SECRET || '').trim(),
      code,
      redirect_uri: `${url.origin}/auth/callback`,
    }),
  });
  const token = await tokenRes.json().catch(() => ({ error: `http_${tokenRes.status}` }));
  if (!token.access_token) {
    // GitHub's error code only (e.g. incorrect_client_credentials); never the secret or the code.
    const reason = String(token.error || 'no_token').replace(/[^a-z0-9_]/gi, '').slice(0, 60);
    console.log('GitHub token exchange failed:', reason, token.error_description || '');
    return redirect(`/login.html?error=github&reason=${reason}`);
  }

  const userRes = await fetch('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${token.access_token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'island-life-simulator' },
  });
  if (!userRes.ok) {
    console.log('GitHub /user failed:', userRes.status);
    return redirect(`/login.html?error=github&reason=user_${userRes.status}`);
  }
  const gh = await userRes.json();
  // The GitHub access token is not stored: it is only used once to read the public profile.

  const user = await upsertUser(env, {
    github_id: gh.id,
    login: gh.login,
    name: gh.name || gh.login,
    avatar: gh.avatar_url || '',
  });
  return startSession(env, request, url, user, 'github');
}

function devAllowed(env, url) {
  return env.DEV_LOGIN === '1' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
}

// Local testing only: signs in a fake user without GitHub. Disabled unless DEV_LOGIN=1 on localhost.
async function devLogin(request, env, url) {
  if (!devAllowed(env, url)) return new Response('Not found', { status: 404 });
  const login = (url.searchParams.get('login') || 'tester').replace(/[^a-z0-9-]/gi, '').slice(0, 39) || 'tester';
  const user = await upsertUser(env, { github_id: -Math.abs(hash32(login)), login, name: login, avatar: '' });
  return startSession(env, request, url, user, 'dev');
}

async function startSession(env, request, url, user, method) {
  const token = randomToken(32);
  const now = Date.now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256(token), user.id, now, now + SESSION_DAYS * 864e5, (request.headers.get('User-Agent') || '').slice(0, 200))
    .run();
  await logEvents(env, user.id, null, [{ type: 'sign_in', data: { method }, t: now }]);
  return redirect('/', [cookie('sid', token, url, SESSION_DAYS * 86400), cookie('oauth_state', '', url, 0)]);
}

async function logout(request, env, url) {
  const token = readCookie(request, 'sid');
  if (token) {
    const user = await currentUser(request, env);
    if (user) await logEvents(env, user.id, null, [{ type: 'sign_out', data: {}, t: Date.now() }]);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  }
  return redirect('/login.html', [cookie('sid', '', url, 0)]);
}

async function upsertUser(env, u) {
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO users (github_id, login, name, avatar, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(github_id) DO UPDATE SET login = excluded.login, name = excluded.name, avatar = excluded.avatar, last_seen = excluded.last_seen`
  ).bind(u.github_id, u.login, u.name, u.avatar, now, now).run();
  return env.DB.prepare('SELECT * FROM users WHERE github_id = ?').bind(u.github_id).first();
}

async function currentUser(request, env) {
  const token = readCookie(request, 'sid');
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  ).bind(await sha256(token), Date.now()).first();
  return row || null;
}

function isAdmin(user, env) {
  const list = (env.ADMIN_LOGINS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(String(user.login).toLowerCase());
}

/* ---------------- API ---------------- */

async function api(request, env, url) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: 'Not signed in' }, 401);
  const path = url.pathname;
  const method = request.method;

  if (path === '/api/me' && method === 'GET') {
    return json({ login: user.login, name: user.name, avatar: user.avatar, admin: isAdmin(user, env), since: user.created_at });
  }

  if (path === '/api/events' && method === 'POST') {
    let body;
    try { body = await request.json(); } catch { return json({ error: 'Bad JSON' }, 400); }
    const events = Array.isArray(body.events) ? body.events.slice(0, MAX_EVENTS_PER_REQUEST) : [];
    const play = typeof body.play === 'string' ? body.play.slice(0, 40) : null;
    const n = await logEvents(env, user.id, play, events);
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), user.id).run();
    return json({ ok: true, stored: n });
  }

  // A player's own data: view, download, delete.
  if (path === '/api/me/events' && method === 'GET') {
    const limit = clampInt(url.searchParams.get('limit'), 1, 5000, 200);
    const rows = await env.DB.prepare('SELECT ts, type, data, play_id FROM events WHERE user_id = ? ORDER BY ts DESC LIMIT ?').bind(user.id, limit).all();
    const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM events WHERE user_id = ?').bind(user.id).first();
    return json({ total: total.n, events: rows.results.map(parseRow) });
  }
  if (path === '/api/me' && method === 'DELETE') {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM events WHERE user_id = ?').bind(user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
    ]);
    return json({ ok: true }, 200, [cookie('sid', '', url, 0)]);
  }

  // Admin only from here.
  if (path.startsWith('/api/admin/')) {
    if (!isAdmin(user, env)) return json({ error: 'Not allowed' }, 403);
    if (path === '/api/admin/summary') {
      const dayAgo = Date.now() - 864e5;
      const [users, active, events, today, types] = await Promise.all([
        env.DB.prepare('SELECT COUNT(*) AS n FROM users').first(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE last_seen > ?').bind(dayAgo).first(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM events').first(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM events WHERE ts > ?').bind(dayAgo).first(),
        env.DB.prepare('SELECT type, COUNT(*) AS n FROM events WHERE ts > ? GROUP BY type ORDER BY n DESC LIMIT 20').bind(dayAgo).all(),
      ]);
      return json({ users: users.n, active24h: active.n, events: events.n, events24h: today.n, types24h: types.results });
    }
    if (path === '/api/admin/users') {
      const rows = await env.DB.prepare(
        `SELECT u.id, u.login, u.name, u.avatar, u.created_at, u.last_seen,
                (SELECT COUNT(*) FROM events e WHERE e.user_id = u.id) AS events,
                (SELECT COUNT(DISTINCT play_id) FROM events e WHERE e.user_id = u.id AND play_id IS NOT NULL) AS plays
         FROM users u ORDER BY u.last_seen DESC LIMIT 500`
      ).all();
      return json({ users: rows.results });
    }
    if (path === '/api/admin/events') {
      const limit = clampInt(url.searchParams.get('limit'), 1, 1000, 200);
      const uid = url.searchParams.get('user');
      const type = url.searchParams.get('type');
      let sql = 'SELECT e.ts, e.type, e.data, e.play_id, u.login FROM events e JOIN users u ON u.id = e.user_id WHERE 1=1';
      const args = [];
      if (uid) { sql += ' AND e.user_id = ?'; args.push(Number(uid)); }
      if (type) { sql += ' AND e.type = ?'; args.push(type); }
      sql += ' ORDER BY e.ts DESC LIMIT ?'; args.push(limit);
      const rows = await env.DB.prepare(sql).bind(...args).all();
      return json({ events: rows.results.map(parseRow) });
    }
  }
  return json({ error: 'Not found' }, 404);
}

async function logEvents(env, userId, play, events) {
  const now = Date.now();
  const stmts = [];
  for (const e of events) {
    if (!e || typeof e.type !== 'string') continue;
    const type = e.type.replace(/[^a-z0-9_]/gi, '').slice(0, 40);
    if (!type) continue;
    let data = JSON.stringify(e.data ?? {});
    if (data.length > MAX_EVENT_BYTES) data = JSON.stringify({ truncated: true });
    // Client clocks can be wrong: keep their time only if it is within a day of ours.
    const ts = Number.isFinite(e.t) && Math.abs(e.t - now) < 864e5 ? Math.round(e.t) : now;
    stmts.push(env.DB.prepare('INSERT INTO events (user_id, play_id, ts, type, data) VALUES (?, ?, ?, ?, ?)').bind(userId, play, ts, type, data));
  }
  if (stmts.length) await env.DB.batch(stmts);
  return stmts.length;
}

/* ---------------- helpers ---------------- */

function asset(env, request, path) {
  const u = new URL(request.url);
  u.pathname = path === '/' ? '/index.html' : path;
  return env.ASSETS.fetch(new Request(u.toString(), request));
}

function parseRow(r) {
  let data = {};
  try { data = JSON.parse(r.data); } catch {}
  return { ...r, data };
}

function json(obj, status = 200, cookies = []) {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(obj), { status, headers: h });
}

function redirect(to, cookies = []) {
  const h = new Headers({ Location: to, 'Cache-Control': 'no-store' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers: h });
}

function cookie(name, value, url, maxAge) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function readCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function randomToken(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function hash32(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) || 1;
}

function clampInt(v, lo, hi, d) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
}
