import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { unitAccessible, sequenceUnlocked, priorityTopics } from '../src/story-progress.js';
const json = async name => JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), 'utf8'));
const reading = await json('data/history-reading.json');
const units = (await json('data/study-units.json')).units.slice().sort((a, b) => a.order - b.order);
const empty = { completedTopics: [], completedUnits: [], readUnits: [], readItems: {} };
const before = JSON.stringify(empty);
for (const id of ['U09', 'U14']) {
  const index = units.findIndex(u => u.id === id);
  assert.equal(sequenceUnlocked(empty, units, index), false);
  assert.equal(unitAccessible(empty, units, index, reading), true);
  assert.ok(priorityTopics(reading, id).length);
}
assert.equal(unitAccessible(empty, units, 1, reading), false);
assert.equal(JSON.stringify(empty), before, 'consultar acceso no modifica progreso');
const exceptionalPass = { ...empty, completedUnits: ['U09', 'U14'] };
for (const id of ['U09', 'U14']) {
  const next = units.findIndex(u => u.id === id) + 1;
  assert.equal(unitAccessible(exceptionalPass, units, next, reading), false, 'no abrir en cadena por completar una excepción');
}
assert.deepEqual(priorityTopics(reading, 'U14'), ['especifico-28'], 'el acceso prioritario no afecta al tema de mecenazgo');
const questions = await json('data/questions.json');
const old = JSON.parse(execFileSync('git', ['show', 'HEAD:data/questions.json'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }));
const byId = new Map(questions.map(q => [q.id, q]));
for (const q of old) assert.deepEqual(byId.get(q.id), q, `pregunta anterior alterada: ${q.id}`);
const added = questions.filter(q => /^m3-(?:pci|pi)-20261203-/.test(q.id));
assert.equal(added.filter(q => q.topicId === 'especifico-11').length, 18);
assert.equal(added.filter(q => q.topicId === 'especifico-28').length, 33);
for (const q of added) {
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
const previousReading = JSON.parse(execFileSync('git', ['show', 'HEAD:data/history-reading.json'], { encoding: 'utf8' }));
assert.deepEqual(reading.units, previousReading.units, 'mismos identificadores de lecturas, sin invalidar lecturas anteriores');
assert.deepEqual(await json('data/study-units.json'), JSON.parse(execFileSync('git', ['show', 'HEAD:data/study-units.json'], { encoding: 'utf8' })), 'sin cambiar mundos, orden ni ponderaciones');
console.log(JSON.stringify({ ok: true, newQuestions: added.length, oldQuestionsPreserved: old.length, priorityAccessWithoutFakeCompletion: true, readingIdsPreserved: true }));
