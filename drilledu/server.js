const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { db } = require('./db');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;

const sessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, keyHex] = String(stored).split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 100_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie;
  if (!header) return out;
  header.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    userId: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  return token;
}

function getSession(req) {
  const token = parseCookies(req).drilledu_session;
  if (!token) return null;
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, ...session };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-()]{6,19}$/;

async function handleApi(req, res, pathname) {
  // AUTH: Register
  if (req.method === 'POST' && pathname === '/api/register') {
    try {
      const { name, email, phone, password, confirmPassword } = await parseBody(req);
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPhone = String(phone || '').trim();
      const rawPw = String(password || '');
      const rawConfirm = String(confirmPassword || '');

      if (cleanName.length < 2) return sendJson(res, 400, { error: 'Full name must be at least 2 characters.' });
      if (!EMAIL_RE.test(cleanEmail)) return sendJson(res, 400, { error: 'Please provide a valid email address.' });
      if (!PHONE_RE.test(cleanPhone)) return sendJson(res, 400, { error: 'Please provide a valid phone number.' });
      if (rawPw.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters long.' });
      if (rawPw !== rawConfirm) return sendJson(res, 400, { error: 'Passwords do not match.' });

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
      if (existing) return sendJson(res, 409, { error: 'An account with this email already exists.' });

      const user = {
        id: crypto.randomUUID(),
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password_hash: hashPassword(rawPw),
        created_at: new Date().toISOString()
      };
      db.prepare(
        'INSERT INTO users (id, name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.id, user.name, user.email, user.phone, user.password_hash, user.created_at);

      const token = createSession(user);
      return sendJson(
        res,
        201,
        { user: { id: user.id, name: user.name, email: user.email, phone: user.phone } },
        { 'Set-Cookie': `drilledu_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400` }
      );
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid request.' });
    }
  }

  // AUTH: Login
  if (req.method === 'POST' && pathname === '/api/login') {
    try {
      const { email, password } = await parseBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      const rawPw = String(password || '');

      if (!EMAIL_RE.test(cleanEmail) || !rawPw) {
        return sendJson(res, 400, { error: 'Email and password are required.' });
      }

      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (!user || !verifyPassword(rawPw, user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password.' });
      }

      const token = createSession(user);
      return sendJson(
        res,
        200,
        { user: { id: user.id, name: user.name, email: user.email, phone: user.phone } },
        { 'Set-Cookie': `drilledu_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400` }
      );
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid request.' });
    }
  }

  // AUTH: Logout
  if (req.method === 'POST' && pathname === '/api/logout') {
    const session = getSession(req);
    if (session) sessions.delete(session.token);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'drilledu_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  // PROFILE: Get & Update
  if (req.method === 'GET' && pathname === '/api/me') {
    const session = getSession(req);
    if (!session) return sendJson(res, 401, { error: 'Not authenticated.' });
    return sendJson(res, 200, {
      user: { id: session.userId, name: session.name, email: session.email, phone: session.phone }
    });
  }

  if (req.method === 'PUT' && pathname === '/api/profile') {
    const session = getSession(req);
    if (!session) return sendJson(res, 401, { error: 'Not authenticated.' });
    try {
      const { name, phone } = await parseBody(req);
      const cleanName = String(name || '').trim();
      const cleanPhone = String(phone || '').trim();

      if (cleanName.length < 2) return sendJson(res, 400, { error: 'Full name must be at least 2 characters.' });
      if (!PHONE_RE.test(cleanPhone)) return sendJson(res, 400, { error: 'Please provide a valid phone number.' });

      db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(cleanName, cleanPhone, session.userId);
      session.name = cleanName;
      session.phone = cleanPhone;
      sessions.set(session.token, session);

      return sendJson(res, 200, {
        user: { id: session.userId, name: cleanName, email: session.email, phone: cleanPhone }
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid request.' });
    }
  }

  // DISASTERS: List & Detail
  if (req.method === 'GET' && pathname === '/api/disasters') {
    const disasters = db.prepare('SELECT id, name, icon, overview, prevention FROM disasters').all();
    return sendJson(res, 200, { disasters });
  }

  if (req.method === 'GET' && pathname.startsWith('/api/disasters/')) {
    const id = pathname.split('/').pop();
    const disaster = db.prepare('SELECT id, name, icon, overview, prevention FROM disasters WHERE id = ?').get(id);
    if (!disaster) return sendJson(res, 404, { error: 'Disaster topic not found.' });
    return sendJson(res, 200, { disaster });
  }

  // QUIZ: Fetch & Submit (saves score to quiz_results)
  if (req.method === 'GET' && pathname === '/api/quiz') {
    const rows = db.prepare('SELECT id, question, options_json FROM quiz_questions').all();
    const questions = rows.map(r => ({ id: r.id, q: r.question, options: JSON.parse(r.options_json) }));
    return sendJson(res, 200, { questions });
  }

  if (req.method === 'POST' && pathname === '/api/quiz/submit') {
    try {
      const { answers } = await parseBody(req);
      const rows = db.prepare('SELECT * FROM quiz_questions').all();
      let score = 0;
      const results = rows.map(r => {
        const picked = answers ? answers[r.id] : undefined;
        const correct = picked === r.answer_index;
        if (correct) score++;
        return { id: r.id, picked, correctAnswer: r.answer_index, correct, explain: r.explanation };
      });
      const session = getSession(req);
      db.prepare('INSERT INTO quiz_results (user_id, score, total, created_at) VALUES (?, ?, ?, ?)')
        .run(session ? session.userId : null, score, rows.length, new Date().toISOString());

      return sendJson(res, 200, { score, total: rows.length, results });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid submission.' });
    }
  }

  // SEARCH
  if (req.method === 'GET' && pathname === '/api/search') {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const q = (urlObj.searchParams.get('q') || '').trim();
    const like = `%${q}%`;
    const results = q
      ? db.prepare('SELECT * FROM disasters WHERE name LIKE ? OR overview LIKE ? OR prevention LIKE ?').all(like, like, like)
      : db.prepare('SELECT * FROM disasters').all();
    return sendJson(res, 200, { query: q, count: results.length, results });
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

function serveStatic(req, res, pathname) {
  let target = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(ROOT_DIR, target));

  if (!filePath.startsWith(ROOT_DIR) || target.startsWith('/data') || target === '/server.js' || target === '/db.js') {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url.pathname);
  } else {
    serveStatic(req, res, url.pathname);
  }
});

server.listen(PORT, () => {
  console.log(`DrillEdu SQLite server running at http://localhost:${PORT}`);
});
