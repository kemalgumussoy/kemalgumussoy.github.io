'use strict';
// POST { text } -> {}  (no server audio; the app falls back to the browser's
// German speechSynthesis voice, exactly as in the original.)
const L = require('../_lib.js');

module.exports = async function (req, res) {
  if (!L.requireUser(req, res)) return;
  return L.sendJson(res, 200, {});
};
