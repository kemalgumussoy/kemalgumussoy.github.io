'use strict';
// POST (or GET) -> clear the session cookie.
const L = require('../_lib.js');

module.exports = async function (req, res) {
  L.clearSessionCookie(res);
  return L.sendJson(res, 200, { ok: true });
};
