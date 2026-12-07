'use strict';
// POST { topicTitle, outline, speechText, slidesNotes } -> { cards: [...] }
const L = require('../_lib.js');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.sendJson(res, 405, { error: 'Method not allowed' });
  if (!L.requireUser(req, res)) return;
  try {
    const b = await L.readBody(req);
    const prompt =
      'Du bist ein erfahrener Deutschlehrer für DSD I / Niveau B1 an der türkischen Schule İELEV. ' +
      'Erstelle aus den folgenden Präsentations-Inhalten die wichtigsten B1-Vokabeln UND passende Redemittel ' +
      '(feste Wendungen für eine mündliche Präsentation).\n\n' +
      'Thema: ' + L.clamp(b.topicTitle, 2000) + '\n' +
      'Gliederung: ' + L.clamp(b.outline, 8000) + '\n' +
      'Redetext: ' + L.clamp(b.speechText, 30000) + '\n' +
      'Notizen: ' + L.clamp(b.slidesNotes, 20000) + '\n\n' +
      'Antworte AUSSCHLIESSLICH mit einem JSON-Array von Objekten, jedes mit genau diesen Feldern:\n' +
      '"de" (deutsches Wort/Redemittel), "tr" (türkische Übersetzung), ' +
      '"example" (deutscher Beispielsatz, B1), "exampleTr" (türkische Übersetzung des Beispielsatzes), ' +
      '"category" ("Vokabel" oder "Redemittel"). Gib 12 bis 20 Einträge zurück. Kein weiterer Text.';
    const text = await L.geminiGenerate({ contents: [{ role: 'user', parts: [{ text: prompt }] }], json: true });
    const cards = L.asArray(L.parseJsonLoose(text), 'cards').map(L.normCard);
    return L.sendJson(res, 200, { cards: cards });
  } catch (err) {
    return L.sendJson(res, 502, { error: String(err && err.message || err).slice(0, 300) });
  }
};
