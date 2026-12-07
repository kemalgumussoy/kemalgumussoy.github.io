'use strict';
// Shared helpers for the MK-Held backend (Vercel serverless, Node runtime).
// Pure Node: no npm dependencies. Secrets (Gemini key, session secret) live
// only in Vercel environment variables and never reach the browser.

const crypto = require('crypto');

const ALLOWED_DOMAIN = 'ielev.k12.tr';
const COOKIE_NAME = 'mk_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlJson(obj) { return b64url(JSON.stringify(obj)); }
function fromB64url(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

function sessionSecret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error('SESSION_SECRET is not configured');
  return s;
}

// Compact signed token: base64url(payload).base64url(HMAC-SHA256)
function signSession(payload) {
  const body = b64urlJson(payload);
  const mac = b64url(crypto.createHmac('sha256', sessionSecret()).update(body).digest());
  return body + '.' + mac;
}
function verifySession(token) {
  if (!token || typeof token !== 'string' || token.indexOf('.') === -1) return null;
  const [body, mac] = token.split('.');
  let expected;
  try { expected = b64url(crypto.createHmac('sha256', sessionSecret()).update(body).digest()); }
  catch (e) { return null; }
  const a = Buffer.from(mac || ''), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let payload;
  try { payload = JSON.parse(fromB64url(body).toString('utf8')); } catch (e) { return null; }
  if (!payload || !payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers && req.headers.cookie;
  if (!raw) return out;
  raw.split(';').forEach(function (p) {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function setSessionCookie(res, token) {
  const parts = [
    COOKIE_NAME + '=' + token,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Max-Age=' + Math.floor(SESSION_TTL_MS / 1000)
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', COOKIE_NAME + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
}

function getUser(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  return verifySession(token);
}

// Guard for the Gemini endpoints: only a signed-in İELEV user may call them,
// so the Gemini key is never exposed to anonymous traffic.
function requireUser(req, res) {
  const u = getUser(req);
  if (!u) { sendJson(res, 401, { error: 'Nicht angemeldet. Bitte erneut mit deiner İELEV-E-Mail anmelden.' }); return null; }
  return u;
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  return await new Promise(function (resolve) {
    let data = '';
    req.on('data', function (c) { data += c; if (data.length > 8e6) req.destroy(); });
    req.on('end', function () { try { resolve(JSON.parse(data || '{}')); } catch (e) { resolve({}); } });
    req.on('error', function () { resolve({}); });
  });
}

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function clamp(s, n) { s = (s == null) ? '' : String(s); return s.length > n ? s.slice(0, n) : s; }

// Verify a Google ID token (the GIS "credential"). Uses Google's tokeninfo
// endpoint — no extra dependency. Returns the verified profile or throws.
async function verifyGoogleCredential(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error('GOOGLE_CLIENT_ID is not configured');
  if (!credential || typeof credential !== 'string') throw new Error('no credential');
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!r.ok) throw new Error('token verification failed (' + r.status + ')');
  const p = await r.json();
  // audience must be our client, issued by Google, not expired, verified email
  const iss = p.iss || '';
  if (p.aud !== clientId) throw new Error('aud mismatch');
  if (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') throw new Error('bad issuer');
  if (p.exp && Date.now() / 1000 > Number(p.exp)) throw new Error('expired');
  const email = String(p.email || '').toLowerCase();
  const emailVerified = p.email_verified === true || p.email_verified === 'true';
  if (!email || !emailVerified) throw new Error('email not verified');
  // Must be an İELEV Workspace account.
  const okDomain = (p.hd && String(p.hd).toLowerCase() === ALLOWED_DOMAIN) || email.endsWith('@' + ALLOWED_DOMAIN);
  if (!okDomain) { const e = new Error('domain'); e.code = 'DOMAIN'; throw e; }
  return { email: email, name: p.name || p.given_name || email.split('@')[0], picture: p.picture || '' };
}

// Call Gemini (REST, no SDK). `systemInstruction` may be a plain string
// (as the app sends it) or a Gemini object.
async function geminiGenerate(opts) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const body = { contents: opts.contents || [] };
  if (opts.systemInstruction) {
    body.systemInstruction = (typeof opts.systemInstruction === 'string')
      ? { parts: [{ text: opts.systemInstruction }] }
      : opts.systemInstruction;
  }
  body.generationConfig = Object.assign({}, opts.generationConfig || {});
  if (opts.json) body.generationConfig.responseMimeType = 'application/json';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) {
    let detail = ''; try { detail = (await r.text()).slice(0, 300); } catch (e) {}
    throw new Error('Gemini ' + r.status + (detail ? ': ' + detail : ''));
  }
  const data = await r.json();
  const cand = data && data.candidates && data.candidates[0];
  const parts = (cand && cand.content && cand.content.parts) || [];
  return parts.map(function (p) { return p && p.text ? p.text : ''; }).join('');
}

// Parse a JSON array/object out of a model reply, tolerating code fences.
function parseJsonLoose(text) {
  if (text == null) return null;
  let t = String(text).trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  try { return JSON.parse(t); } catch (e) {}
  const first = Math.min.apply(null, ['{', '['].map(function (c) { const i = t.indexOf(c); return i === -1 ? Infinity : i; }));
  const last = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (first !== Infinity && last > first) { try { return JSON.parse(t.slice(first, last + 1)); } catch (e) {} }
  return null;
}

function asArray(v, key) {
  if (Array.isArray(v)) return v;
  if (v && Array.isArray(v[key])) return v[key];
  return [];
}
function normCard(c) {
  c = c || {};
  const cat = (c.category === 'Redemittel') ? 'Redemittel' : 'Vokabel';
  return {
    de: String(c.de || c.german || c.wort || ''),
    tr: String(c.tr || c.turkish || c.tuerkisch || ''),
    example: String(c.example || c.beispiel || c.beispielsatz || ''),
    exampleTr: String(c.exampleTr || c.beispielTr || ''),
    category: cat
  };
}

module.exports = {
  ALLOWED_DOMAIN, SESSION_TTL_MS,
  signSession, verifySession, setSessionCookie, clearSessionCookie,
  getUser, requireUser, readBody, sendJson, clamp,
  verifyGoogleCredential, geminiGenerate, parseJsonLoose, asArray, normCard
};
