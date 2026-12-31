const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]', 'utf8');

// In-memory session store: token -> { userId, email, name, expiresAt }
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

function readUsers() {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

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
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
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
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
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
  const cookies = parseCookies(req);
  const token = cookies.drilledu_session;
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
  if (req.method === 'POST' && pathname === '/api/register') {
    try {
      const { name, email, phone, password, confirmPassword } = await parseBody(req);
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPhone = String(phone || '').trim();
      const rawPw = String(password || '');
      const rawConfirm = String(confirmPassword || '');

      if (cleanName.length < 2) {
        return sendJson(res, 400, { error: 'Full name must be at least 2 characters.' });
      }
      if (!EMAIL_RE.test(cleanEmail)) {
        return sendJson(res, 400, { error: 'Please provide a valid email address.' });
      }
      if (!PHONE_RE.test(cleanPhone)) {
        return sendJson(res, 400, { error: 'Please provide a valid phone number.' });
      }
      if (rawPw.length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters long.' });
      }
      if (rawPw !== rawConfirm) {
        return sendJson(res, 400, { error: 'Passwords do not match.' });
      }

      const users = readUsers();
      if (users.some(u => u.email === cleanEmail)) {
        return sendJson(res, 409, { error: 'An account with this email already exists.' });
      }

      const newUser = {
        id: crypto.randomUUID(),
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash: hashPassword(rawPw),
        createdAt: new Date().toISOString()
      };
      users.push(newUser);
      writeUsers(users);

      const token = createSession(newUser);
      return sendJson(
        res,
        201,
        { user: { id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone } },
        { 'Set-Cookie': `drilledu_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400` }
      );
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid request.' });
    }
  }

  if (req.method === 'POST' && pathname === '/api/login') {
    try {
      const { email, password } = await parseBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      const rawPw = String(password || '');

      if (!EMAIL_RE.test(cleanEmail) || !rawPw) {
        return sendJson(res, 400, { error: 'Email and password are required.' });
      }

      const users = readUsers();
      const user = users.find(u => u.email === cleanEmail);
      if (!user || !verifyPassword(rawPw, user.passwordHash)) {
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

  if (req.method === 'POST' && pathname === '/api/logout') {
    const session = getSession(req);
    if (session) sessions.delete(session.token);
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': 'drilledu_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' }
    );
  }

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

      if (cleanName.length < 2) {
        return sendJson(res, 400, { error: 'Full name must be at least 2 characters.' });
      }
      if (!PHONE_RE.test(cleanPhone)) {
        return sendJson(res, 400, { error: 'Please provide a valid phone number.' });
      }

      const users = readUsers();
      const user = users.find(u => u.id === session.userId);
      if (!user) return sendJson(res, 404, { error: 'User not found.' });

      user.name = cleanName;
      user.phone = cleanPhone;
      writeUsers(users);

      session.name = cleanName;
      session.phone = cleanPhone;
      sessions.set(session.token, session);

      return sendJson(res, 200, {
        user: { id: user.id, name: user.name, email: user.email, phone: user.phone }
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid request.' });
    }
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

function serveStatic(req, res, pathname) {
  let target = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(ROOT_DIR, target));

  // Prevent directory traversal and block access to server/data files
  if (!filePath.startsWith(ROOT_DIR) || target.startsWith('/data') || target === '/server.js') {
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
  console.log(`DrillEdu server running at http://localhost:${PORT}`);
});
