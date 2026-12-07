'use strict';
// POST { credential } -> verify Google ID token, enforce @ielev.k12.tr,
// issue a signed session cookie. Returns { email, name }.
const L = require('../_lib.js');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.sendJson(res, 405, { error: 'Method not allowed' });
  try {
    const body = await L.readBody(req);
    const profile = await L.verifyGoogleCredential(body.credential);
    const exp = Date.now() + L.SESSION_TTL_MS;
    const token = L.signSession({ email: profile.email, name: profile.name, exp: exp });
    L.setSessionCookie(res, token);
    return L.sendJson(res, 200, { email: profile.email, name: profile.name, picture: profile.picture });
  } catch (err) {
    if (err && err.code === 'DOMAIN') {
      return L.sendJson(res, 403, { error: 'Nur @ielev.k12.tr-Konten dürfen sich anmelden. / Sadece @ielev.k12.tr hesapları giriş yapabilir.' });
    }
    return L.sendJson(res, 401, { error: 'Anmeldung fehlgeschlagen. / Giriş başarısız.', detail: String(err && err.message || err).slice(0, 200) });
  }
};
