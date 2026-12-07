'use strict';
// POST { contents, systemInstruction } -> { text }   (same contract as the original app)
const L = require('../_lib.js');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.sendJson(res, 405, { error: 'Method not allowed' });
  if (!L.requireUser(req, res)) return;
  try {
    const body = await L.readBody(req);
    const contents = Array.isArray(body.contents) ? body.contents : [];
    const text = await L.geminiGenerate({ contents: contents, systemInstruction: body.systemInstruction });
    return L.sendJson(res, 200, { text: text });
  } catch (err) {
    return L.sendJson(res, 502, { error: String(err && err.message || err).slice(0, 300) });
  }
};
