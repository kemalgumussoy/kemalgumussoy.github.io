'use strict';
// POST { textContent, prompt, isJson, ... } -> { data: [cards] }
const L = require('../_lib.js');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.sendJson(res, 405, { error: 'Method not allowed' });
  if (!L.requireUser(req, res)) return;
  try {
    const b = await L.readBody(req);
    const text = L.clamp(b.textContent || b.text || '', 120000);
    const instruction = b.prompt ? String(b.prompt) :
      'Extrahiere oder erstelle aus diesem Dokument die wichtigsten B1-Vokabeln und Redemittel.';
    const prompt =
      'Du bist ein Deutschlehrer (B1 / DSD I) an der Schule İELEV.\n' + instruction + '\n\n' +
      'Dokument-Inhalt:\n"""\n' + text + '\n"""\n\n' +
      'Antworte AUSSCHLIESSLICH mit einem JSON-Array von Objekten mit genau diesen Feldern: ' +
      '"de" (Deutsch), "tr" (Türkisch), "example" (deutscher Beispielsatz), ' +
      '"exampleTr" (türkischer Beispielsatz), "category" ("Vokabel" oder "Redemittel"). Kein weiterer Text.';
    const out = await L.geminiGenerate({ contents: [{ role: 'user', parts: [{ text: prompt }] }], json: true });
    const data = L.asArray(L.parseJsonLoose(out), 'data').map(L.normCard);
    return L.sendJson(res, 200, { data: data });
  } catch (err) {
    return L.sendJson(res, 502, { error: String(err && err.message || err).slice(0, 300) });
  }
};
