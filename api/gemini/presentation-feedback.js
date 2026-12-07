'use strict';
// POST { topicTitle, outline, speechText, slidesNotes, rawContent } -> { feedback: {...} }
const L = require('../_lib.js');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.sendJson(res, 405, { error: 'Method not allowed' });
  if (!L.requireUser(req, res)) return;
  try {
    const b = await L.readBody(req);
    const material = b.speechText || b.rawContent || '';
    const prompt =
      'Du bist ein strenger, aber motivierender Deutschlehrer (DSD I / B1) an der Schule İELEV. ' +
      'Gib einem Schüler konstruktives Feedback zu seiner mündlichen Präsentation. Schreibe auf Deutsch; ' +
      'Erklärungen dürfen zusätzlich kurz auf Türkisch sein.\n\n' +
      'Thema: ' + L.clamp(b.topicTitle, 2000) + '\n' +
      'Gliederung: ' + L.clamp(b.outline, 8000) + '\n' +
      'Präsentation / Redetext: ' + L.clamp(material, 60000) + '\n' +
      'Notizen: ' + L.clamp(b.slidesNotes, 20000) + '\n\n' +
      'Antworte AUSSCHLIESSLICH mit einem JSON-Objekt mit genau diesen Feldern:\n' +
      '"summary" (kurze Gesamteinschätzung, 2-3 Sätze, Deutsch), ' +
      '"errors" (Array von {"original","correction","explanation"}), ' +
      '"strengths" (Array von Strings), "improvements" (Array von Strings). ' +
      'Wenn es keine sprachlichen Fehler gibt, gib ein leeres errors-Array zurück. Kein weiterer Text.';
    const text = await L.geminiGenerate({ contents: [{ role: 'user', parts: [{ text: prompt }] }], json: true });
    const fb = L.parseJsonLoose(text) || {};
    const feedback = {
      summary: String(fb.summary || ''),
      errors: L.asArray(fb, 'errors').map(function (e) {
        e = e || {};
        return {
          original: String(e.original || e.fehler || ''),
          correction: String(e.correction || e.korrektur || ''),
          explanation: String(e.explanation || e.erklaerung || e['erklärung'] || '')
        };
      }),
      strengths: L.asArray(fb, 'strengths').map(String),
      improvements: L.asArray(fb, 'improvements').map(String)
    };
    return L.sendJson(res, 200, { feedback: feedback });
  } catch (err) {
    return L.sendJson(res, 502, { error: String(err && err.message || err).slice(0, 300) });
  }
};
