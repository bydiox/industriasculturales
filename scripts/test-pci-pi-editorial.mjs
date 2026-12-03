import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { sampleQuestions } from '../src/questions.js';
const read = p => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const json = async p => JSON.parse(await read(p));
const [questions, review, studyPlan, poolTarget, examConfig] = await Promise.all(['data/questions.json', 'data/imports/m3-pci-pi-editorial-review-20261203.json', 'data/study-units.json', 'data/pool-target.json', 'data/exam-config.json'].map(json));
const byId = new Map(questions.map(q => [q.id, q]));
const active = q => q.active === true || (q.active !== false && q.origin?.historical !== true);
assert.equal(review.questions.length, 115);
assert.equal(new Set(review.questions.map(q => q.id)).size, 115);
assert.equal(review.questions.filter(q => q.decision === 'rewritten').length, 106);
assert.equal(review.questions.filter(q => q.decision === 'retired').length, 9);
const sources = new Map(), studySources = new Map();
for (const item of review.questions) {
  const q = byId.get(item.id);
  assert.ok(q, 'todos los IDs siguen existiendo para historial y sesiones');
  assert.equal(createHash('sha256').update(JSON.stringify(q)).digest('hex'), item.afterSha256, `contenido cambiado después de la revisión: ${q.id}`);
  assert.equal(q.editorialReview.revision, review.revision);
  if (item.decision === 'retired') { assert.equal(q.active, false); continue; }
  assert.equal(active(q), true);
  assert.equal(q.options.length, 4);
  assert.equal(new Set(q.options.map(o => o.text.trim().toLowerCase())).size, 4);
  assert.ok(q.studyGroup);
  assert.ok(q.explanation.length >= 100);
  assert.equal(q.source.lawId, item.source.lawId);
  if (!sources.has(q.source.lawId)) sources.set(q.source.lawId, await read(`data/laws/${q.source.lawId}.html`));
  const html = sources.get(q.source.lawId), at = html.indexOf(`id="${q.source.anchorId}"`);
  assert.ok(at >= 0, q.id);
  if (!studySources.has(q.source.lawId)) studySources.set(q.source.lawId, await read(`data/laws/${q.source.lawId}-B.html`));
  assert.ok(studySources.get(q.source.lawId).includes(`id="${q.source.anchorId}"`), `el visor acotado no contiene el ancla: ${q.id}`);
  const article = html.slice(at, html.indexOf('</article>', at)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.ok(article.toLowerCase().includes(item.testedPhrase.toLowerCase()), `evidencia no pertenece al artículo: ${q.id}`);
  const counts = q.options.map(o => o.text.split(/\s+/).length);
  const correct = counts[q.options.findIndex(o => o.id === q.correctOptionId)];
  const other = q.options.filter(o => o.id !== q.correctOptionId).map(o => o.text.split(/\s+/).length).sort((a, b) => a - b);
  assert.ok(correct / other[1] >= 0.7 && correct / other[1] <= 1.35, `posible pista de longitud: ${q.id} ${counts}`);
  assert.ok(Math.max(...counts) / Math.min(...counts) <= 2, `opciones descompensadas: ${q.id}`);
}
const byTopic = questions.reduce((a, q) => ((a[q.topicId] ||= []).push(q), a), {});
const content = { questions, byTopic, unitsById: Object.fromEntries(studyPlan.units.map(u => [u.id, u])), studyPlan, poolTarget, examConfig };
const retiredIds = new Set(review.questions.filter(q => q.decision === 'retired').map(q => q.id));
for (let run = 0; run < 120; run++) {
  for (const [mode, id, count, groupCount] of [['historia-tema', 'especifico-11', 12, 4], ['historia-tema', 'especifico-28', 18, 8], ['historia-unidad', 'U09', 16, 4], ['historia-unidad', 'U14', 24, 0]]) {
    const sample = sampleQuestions(content, mode, id).questions;
    assert.equal(sample.length, count);
    assert.equal(new Set(sample.map(q => q.id)).size, count);
    assert.ok(sample.every(q => !retiredIds.has(q.id)));
    if (groupCount) assert.equal(new Set(sample.map(q => q.studyGroup)).size, groupCount);
    const previousIds = sample.map(q => q.id);
    const next = sampleQuestions(content, mode, id, 'aleatorio', previousIds).questions;
    const pool = mode === 'historia-tema' ? byTopic[id].filter(active) : content.unitsById[id].topicIds.flatMap(t => byTopic[t] || []).filter(active);
    if (mode === 'historia-tema') assert.equal(next.filter(q => !previousIds.includes(q.id)).length, Math.min(count, pool.length - count), 'máximo de preguntas nuevas en el reintento');
  }
}
assert.ok(sampleQuestions(content, 'libre').questions.every(q => !retiredIds.has(q.id)));
console.log(JSON.stringify({ ok: true, reviewed: 115, rewritten: 106, retired: 9, topicTests: [12, 18], unitTests: [16, 24], legalEvidence: true, optionLengthChecks: true, balancedCoverageAndRetries: true, note: 'Las comprobaciones automáticas acompañan, no sustituyen, la revisión jurídica y editorial individual.' }));
