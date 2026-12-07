'use strict';
// GET -> current session user, or 401.
const L = require('../_lib.js');

module.exports = async function (req, res) {
  const u = L.getUser(req);
  if (!u) return L.sendJson(res, 401, { error: 'not signed in' });
  return L.sendJson(res, 200, { email: u.email, name: u.name });
};
