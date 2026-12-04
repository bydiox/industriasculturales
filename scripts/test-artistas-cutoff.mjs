import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { requiredReadingItems, lawExcludedFromTest } from '../src/legal-scope.js';
import { sampleQuestions } from '../src/questions.js';
const json = async p => JSON.parse(await readFile(p, 'utf8'));
const [qs, scope, reading, plan, poolTarget, examConfig, manifest, audit] = await Promise.all(['data/questions.json', 'data/study-scope.json', 'data/history-reading.json', 'data/study-units.json', 'data/pool-target.json', 'data/exam-config.json', 'data/laws/laws-manifest.json', 'data/imports/artistas-cutoff-review-20261204.json'].map(json));
const prior = p => JSON.parse(execFileSync('git', ['show', `HEAD:${p}`], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }));
const old = prior('data/questions.json'), byId = new Map(qs.map(q => [q.id, q]));
const touched = new Set([...audit.revisedQuestionIds, ...audit.retiredQuestionIds]);
for (const q of old) {
  const current = byId.get(q.id);
  assert.ok(current, `ID eliminado: ${q.id}`);
  if (!touched.has(q.id)) assert.deepEqual(current, q, `Cambio ajeno: ${q.id}`);
  else {
    assert.equal(current.topicId, q.topicId);
    assert.equal(current.correctOptionId, q.correctOptionId, 'mantener respuestas de sesiones anteriores');
    assert.deepEqual(current.options.map(o => o.id), q.options.map(o => o.id));
  }
}
const active = q => q.active === true || (q.active !== false && q.origin?.historical !== true);
assert.equal(qs.filter(active).filter(q => q.source?.lawId === 'rd-607-2026').length, 0);
assert.equal(qs.filter(active).filter(q => q.source?.lawId === 'rd-1435-1985').length, 10);
assert.equal(byId.get('m3-contract-016').active, false);
assert.ok(lawExcludedFromTest(scope, 'rd-607-2026'));
assert.equal(scope.laws['rd-607-2026'].applicableLawId, 'rd-1435-1985');
assert.deepEqual(reading, prior('data/history-reading.json'), 'no se cambian IDs ni acceso prioritario de lecturas');
assert.deepEqual(plan, prior('data/study-units.json'), 'sin tocar estructura ni reglas de estudio');
const raw = structuredClone(reading.units.U04), rawBefore = structuredClone(raw);
const required = requiredReadingItems(raw, scope);
assert.ok(!required.some(i => i.ref === 'rd-607-2026'));
assert.ok(required.some(i => i.ref === 'rd-1435-1985'));
assert.deepEqual(raw, rawBefore, 'la exclusión no muta el catálogo ni el progreso');
for (const name of ['rd-1435-1985-artistas.html', 'rd-1435-1985-artistas-B.html']) {
  const html = await readFile('data/laws/' + name, 'utf8');
  for (const id of ['a1', 'a3', 'a5', 'a8', 'a10', 'a11', 'a12', 'da']) assert.ok(html.includes(`id="rd-1435-1985-${id}"`));
  assert.ok(html.includes('cualquiera que sea su modalidad y duración'));
  assert.ok(html.includes('no les resulta de aplicación los artículos 2, 6, 7, 8, 9 y 10'));
  assert.ok(html.includes('6 de agosto de 2026'));
}
for (const law of manifest.laws.filter(l => ['rd-1435-1985', 'rd-607-2026'].includes(l.lawId))) {
  const html = await readFile('data/laws/' + law.file, 'utf8');
  const previous = execFileSync('git', ['show', `HEAD:data/laws/${law.file}`], { encoding: 'utf8' });
  for (const [, id] of previous.matchAll(/\sid="([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `Ancla perdida: ${id}`);
}
const content = { questions: qs, byTopic: Object.groupBy(qs, q => q.topicId), studyPlan: plan, poolTarget, examConfig, unitsById: Object.fromEntries(plan.units.map(u => [u.id, u])) };
for (let i = 0; i < 80; i++) for (const [mode, id] of [['historia-tema', 'especifico-45'], ['historia-unidad', 'U04'], ['examen', null], ['libre', null]]) {
  const selection = sampleQuestions(content, mode, id).questions;
  assert.ok(selection.every(q => q.source?.lawId !== 'rd-607-2026'), mode);
}
console.log(JSON.stringify({ ok: true, revised: audit.revisedQuestionIds.length, retired: 1, new: 1, activeArtistas: 10, preservedProgressStructure: true, preservedAnchors: true }));
