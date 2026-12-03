import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { unitAccessible, sequenceUnlocked, priorityTopics } from '../src/story-progress.js';
const json = async name => JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), 'utf8'));
const reading = await json('data/history-reading.json');
const sequentialReading = { ...reading, readingAccess: 'sequential' };
const units = (await json('data/study-units.json')).units.slice().sort((a, b) => a.order - b.order);
const empty = { completedTopics: [], completedUnits: [], readUnits: [], readItems: {} };
const before = JSON.stringify(empty);
for (const id of ['U09', 'U14']) {
  const index = units.findIndex(u => u.id === id);
  assert.equal(sequenceUnlocked(empty, units, index), false);
  assert.equal(unitAccessible(empty, units, index, reading), true);
  assert.ok(priorityTopics(reading, id).length);
}
assert.equal(unitAccessible(empty, units, 1, sequentialReading), false);
assert.equal(reading.readingAccess, 'open');
for (let index = 0; index < units.length; index += 1) assert.equal(unitAccessible(empty, units, index, reading), true);
assert.equal(unitAccessible(empty, units, -1, reading), false);
assert.equal(unitAccessible(empty, units, units.length, reading), false);
assert.equal(JSON.stringify(empty), before, 'consultar acceso no modifica progreso');
const exceptionalPass = { ...empty, completedUnits: ['U09', 'U14'] };
for (const id of ['U09', 'U14']) {
  const next = units.findIndex(u => u.id === id) + 1;
  assert.equal(unitAccessible(exceptionalPass, units, next, sequentialReading), false, 'en modo secuencial aprobar una excepción no abre en cadena');
}
assert.deepEqual(priorityTopics(reading, 'U14'), ['especifico-28'], 'el acceso prioritario no afecta al tema de mecenazgo');
const questions = await json('data/questions.json');
const old = JSON.parse(execFileSync('git', ['show', 'HEAD:data/questions.json'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }));
const byId = new Map(questions.map(q => [q.id, q]));
for (const q of old) assert.deepEqual(byId.get(q.id), q, `pregunta anterior alterada: ${q.id}`);
const added = questions.filter(q => /^m3-(?:pci|pi)-20261203-/.test(q.id));
const secondPass = questions.filter(q => /^m3-pi-ampliacion-20261203-/.test(q.id));
assert.equal(secondPass.length, 44);
assert.equal(added.filter(q => q.topicId === 'especifico-11').length, 18);
assert.equal(added.filter(q => q.topicId === 'especifico-28').length, 33);
for (const q of [...added, ...secondPass]) {
  assert.equal(q.options.length, 4);
  assert.ok(q.options.some(o => o.id === q.correctOptionId));
  assert.ok(q.explanation.length >= 100);
  assert.equal(q.origin.historical, false);
  assert.notEqual(q.origin.type, 'official_exam');
  const html = await readFile(new URL(`../data/laws/${q.source.lawId}-B.html`, import.meta.url), 'utf8');
  assert.ok(html.includes(`id="${q.source.anchorId}"`), q.id);
}
const scopes = (await json('data/law-scopes.json')).laws;
for (const id of ['ley-10-2015', 'rdleg-1-1996']) {
  const html = await readFile(new URL(`../data/laws/${id}-B.html`, import.meta.url), 'utf8');
  for (const anchor of scopes[id].anchorIds) assert.ok(html.includes(`id="${anchor}"`), anchor);
}
const piHtml = await readFile(new URL('../data/laws/rdleg-1-1996-B.html', import.meta.url), 'utf8');
const piIds = [...piHtml.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(piIds).size, piIds.length, 'sin anclas duplicadas al agrupar artículos');
assert.equal(scopes['rdleg-1-1996'].readingGroups.length, 8);
const previousScopes = JSON.parse(execFileSync('git', ['show', 'HEAD:data/law-scopes.json'], { encoding: 'utf8' }));
for (const id of previousScopes.laws['rdleg-1-1996'].anchorIds) assert.ok(piIds.includes(id), `ancla antigua perdida: ${id}`);
const guide = await readFile(new URL('../data/sources/fuente-financiacion-pi-B.html', import.meta.url), 'utf8');
for (const id of ['pi-ficha-plazos', 'pi-ficha-derechos', 'pi-contratos-culturales', 'pi-defensa-digital']) assert.ok(guide.includes(`id="${id}"`));
assert.ok(guide.includes('Accesibilidad · artículo 31 ter'));
assert.ok(!guide.includes('Accesibilidad · artículo 31 bis'));
const previousReading = JSON.parse(execFileSync('git', ['show', 'HEAD:data/history-reading.json'], { encoding: 'utf8' }));
assert.deepEqual(reading.units, previousReading.units, 'mismos identificadores de lecturas, sin invalidar lecturas anteriores');
assert.deepEqual(await json('data/study-units.json'), JSON.parse(execFileSync('git', ['show', 'HEAD:data/study-units.json'], { encoding: 'utf8' })), 'sin cambiar mundos, orden ni ponderaciones');
console.log(JSON.stringify({ ok: true, reviewedBatches: added.length + secondPass.length, secondPass: secondPass.length, oldQuestionsPreserved: old.length, priorityAccessWithoutFakeCompletion: true, readingIdsPreserved: true, groupedLegalAnchorsPreserved: true }));
