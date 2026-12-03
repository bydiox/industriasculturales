import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { preparePack, inspectPack, packCacheName, validResource, activatePack, activePack } from '../src/offline-pack.js';
import { progressStore } from '../src/progress-store.js';
import { sampleQuestions } from '../src/questions.js';
import { canDefer, deferStoryTest, recordStoryResult, topicCleared, unitCleared, unitAccessible, readingAccessOpen } from '../src/story-progress.js';

test('lecturas de todos los mundos abiertas sin inventar lecturas ni aprobados', async () => {
  const reading = JSON.parse(await readFile(new URL('../data/history-reading.json', import.meta.url), 'utf8'));
  const { units } = JSON.parse(await readFile(new URL('../data/study-units.json', import.meta.url), 'utf8'));
  const progress = { completedTopics: ['comun-01'], completedUnits: [], readUnits: ['U01'], readItems: ['U05:law:rdleg-5-2015'], deferredTests: {} };
  const before = structuredClone(progress);
  assert.equal(readingAccessOpen(reading), true);
  units.forEach((unit, index) => assert.equal(unitAccessible(progress, units, index, reading), true, unit.id));
  assert.deepEqual(progress, before);
});

const base = 'https://m3.test/';
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
function fakeCaches() {
  const stores = new Map();
  return { stores, async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return { match: async url => store.get(String(url))?.clone(), put: async (url, response) => store.set(String(url), response.clone()) };
  } };
}
const entry = (path, content) => ({ path, bytes: Buffer.byteLength(content), sha256: createHash('sha256').update(content).digest('hex') });
const manifest = { revision: 'test-v1', files: [entry('index.html', 'home'), entry('data/questions.json', 'questions'), entry('data/laws/ce.html', 'law')] };
const bodies = new Map([['index.html', 'home'], ['data/questions.json', 'questions'], ['data/laws/ce.html', 'law']]);
const get = async url => new Response(bodies.get(new URL(url).pathname.slice(1)));

test('el catálogo publicado conserva todos los recursos y las lecturas de Historia', async () => {
  const scope = { self: {} };
  vm.runInNewContext(await readFile(new URL('../offline-manifest.js', import.meta.url), 'utf8'), scope);
  const actual = scope.self.M3_OFFLINE_MANIFEST;
  const paths = new Set(actual.files.map(entry => entry.path));
  for (const entry of actual.files) {
    const body = await readFile(new URL('../' + entry.path, import.meta.url));
    assert.equal(await validResource(new Response(body), entry), true, entry.path);
    assert.ok(!entry.path.endsWith('.pdf'));
  }
  const history = JSON.parse(await readFile(new URL('../data/history-reading.json', import.meta.url)));
  const laws = JSON.parse(await readFile(new URL('../data/laws/laws-manifest.json', import.meta.url))).laws;
  const sources = JSON.parse(await readFile(new URL('../data/study-sources.json', import.meta.url))).documents;
  for (const unit of Object.values(history.units)) {
    for (const id of unit.lawIds || []) {
      const law = laws.find(law => law.lawId === id);
      assert.ok(law, id);
      for (const file of [law.file, law.studyFile, law.fullFile].filter(Boolean)) assert.ok(paths.has('data/laws/' + file), file);
    }
    for (const id of unit.documentIds || []) {
      const document = sources.find(source => source.id === id);
      // Los documentos generales se definen en app.js y se incluyen desde docs/.
      if (document) assert.ok(paths.has(document.file), document.file);
    }
  }
});

test('descarga completa verificada y reapertura de todos los recursos', async () => {
  const caches = fakeCaches();
  assert.equal((await preparePack(manifest, { caches, fetch: get, base })).ready, true);
  assert.equal((await inspectPack(manifest, caches, base, true)).ready, true);
  let calls = 0;
  assert.equal((await preparePack(manifest, { caches, fetch: () => { calls++; throw Error('sin red'); }, base })).ready, true);
  assert.equal(calls, 0);
});
test('la integridad del texto soporta LF de producción y CRLF de Windows', async () => {
  const text = { ...entry('file.js', 'a\nb\n'), text: true };
  assert.equal(await validResource(new Response('a\r\nb\r\n'), text), true);
  assert.equal(await validResource(new Response('a\nb\n'), text), true);
  assert.equal(await validResource(new Response('a\nc\n'), text), false);
  assert.equal(await validResource(new Response('\ufeffa\r\n'), { ...entry('bom.js', '\ufeffa\n'), text: true }), true);
});
test('un recurso fallido no da listo y el reintento descarga solo lo pendiente', async () => {
  const caches = fakeCaches();
  const first = await preparePack(manifest, { caches, fetch: async url => url.endsWith('ce.html') ? new Response('404', { status: 404 }) : get(url), base });
  assert.equal(first.ready, false);
  assert.equal(first.completed, 2);
  const calls = [];
  assert.equal((await preparePack(manifest, { caches, fetch: async url => { calls.push(url); return get(url); }, base })).ready, true);
  assert.deepEqual(calls, [base + 'data/laws/ce.html']);
});
test('rechaza contenido corrupto o de otra versión aunque tenga el mismo tamaño', async () => {
  const caches = fakeCaches();
  await (await caches.open(packCacheName(manifest))).put(base + 'index.html', new Response('xxxx'));
  assert.equal((await inspectPack(manifest, caches, base, true)).ready, false);
  assert.equal((await preparePack(manifest, { caches, fetch: get, base })).ready, true);
  const broken = await preparePack({ ...manifest, revision: 'new' }, { caches, fetch: async () => new Response('xxxx'), base });
  assert.equal(broken.ready, false);
  assert.equal((await inspectPack(manifest, caches, base, true)).ready, true);
});
test('migración conserva progreso previo y aplazar no cuenta como aprobado', () => {
  storage.clear();
  localStorage.setItem('skeleton_progress_v1', JSON.stringify({ completedTopics: ['old'], completedUnits: ['U-old'], answered: 27 }));
  const p = progressStore.load();
  assert.equal(p.answered, 27);
  assert.deepEqual(p.storyFailures, {});
  for (let i = 0; i < 2; i++) recordStoryResult(p, 'historia-tema', 'topic', false);
  assert.equal(canDefer(p, 'historia-tema', 'topic'), false);
  recordStoryResult(p, 'historia-tema', 'topic', false);
  assert.equal(deferStoryTest(p, 'historia-tema', 'topic'), true);
  assert.equal(topicCleared(p, 'topic'), true);
  assert.equal(p.completedTopics.includes('topic'), false);
  recordStoryResult(p, 'historia-tema', 'topic', true);
  assert.equal(p.deferredTests['historia-tema:topic'], undefined);
  for (let i = 0; i < 3; i++) recordStoryResult(p, 'historia-unidad', 'U1', false);
  assert.equal(deferStoryTest(p, 'historia-unidad', 'U1'), true);
  assert.equal(unitCleared(p, 'U1'), true);
  assert.equal(p.completedUnits.includes('U1'), false);
});
test('cambios offline no son sobreescritos ni dados por enviados por respuestas antiguas', () => {
  storage.clear();
  const p = progressStore.save({ completedTopics: ['local'], answered: 40 });
  assert.equal(progressStore.isPending(), true);
  assert.deepEqual(progressStore.reconcile({ completedTopics: ['remote'], answered: 1, updatedAt: '2099-01-01' }).completedTopics, ['local']);
  const newer = progressStore.save({ ...p, answered: 41 });
  assert.equal(progressStore.markSynced(p._localRevision), false);
  assert.equal(progressStore.isPending(), true);
  assert.equal(progressStore.markSynced(newer._localRevision), true);
  assert.equal(progressStore.isPending(), false);
});
test('restaura una copia de seguridad si no hay avances locales y respeta un borrado pendiente', () => {
  storage.clear();
  const restored = progressStore.reconcile({ completedTopics: ['backup'], answered: 10, updatedAt: '2026-01-01' });
  assert.equal(restored.answered, 10);
  assert.equal(progressStore.isPending(), false);
  progressStore.reset();
  assert.equal(progressStore.isPending(), true);
  assert.equal(progressStore.reconcile(restored).answered, 0);
});
test('el arranque offline usa solo una identidad ya verificada y salir la elimina', async () => {
  storage.clear();
  let sessionCalls = 0;
  const auth = {
    getSession: async () => { sessionCalls++; throw Error('sin red'); },
    getUser: async () => ({ data: { user: { id: 'verified-user', email: 'mariahernandezvega@gmail.com' } }, error: null }),
    signOut: async () => ({ error: null })
  };
  const context = vm.createContext({ localStorage, navigator: { onLine: true }, window: { supabase: { createClient: () => ({ auth }) } }, setTimeout, clearTimeout, AbortController });
  const source = (await readFile(new URL('../src/supabase-client.js', import.meta.url), 'utf8')).replace(/\bexport /g, '');
  vm.runInContext(source, context);
  assert.equal(context.offlineUser(), null);
  await context.rememberOfflineUser();
  context.navigator.onLine = false;
  const result = await context.getInitialSession();
  assert.equal(result.offline, true);
  assert.equal(result.session.user.id, 'verified-user');
  assert.equal(sessionCalls, 0);
  await context.signOut();
  assert.equal(context.offlineUser(), null);
  localStorage.setItem('m3_offline_identity_v1', JSON.stringify({ id: 'wrong', email: 'otra@example.test' }));
  assert.equal(context.offlineUser(), null);
});
test('Historia genera reintentos locales distintos y prioriza preguntas menos vistas', () => {
  const questions = Array.from({ length: 12 }, (_, i) => ({ id: `q${i}`, topicId: 't', options: Array(4).fill({}), active: true }));
  const content = { questions, byTopic: { t: questions }, examConfig: {}, studyPlan: { historyRules: { topicQuestionLimit: 3 } } };
  const first = sampleQuestions(content, 'historia-tema', 't').questions.map(q => q.id);
  const second = sampleQuestions(content, 'historia-tema', 't', 'aleatorio', first).questions.map(q => q.id);
  assert.equal(second.some(id => first.includes(id)), false);
  const stats = Object.fromEntries(questions.slice(0, 9).map(q => [q.id, { attempts: 7 }]));
  assert.deepEqual(sampleQuestions(content, 'historia-tema', 't', 'aleatorio', [], stats).questions.map(q => q.id).sort(), ['q10', 'q11', 'q9']);
});
test('worker devuelve recursos offline pero no intercepta API, Auth, POST ni URLs ajenas', async () => {
  const listeners = {};
  const caches = fakeCaches();
  await preparePack(manifest, { caches, fetch: get, base });
  const context = { URL, caches, fetch: async () => { throw Error('sin red'); }, importScripts() {},
    self: { M3_OFFLINE_MANIFEST: manifest, location: { origin: 'https://m3.test' }, registration: { scope: base }, addEventListener: (name, handler) => { listeners[name] = handler; } } };
  vm.runInNewContext(await readFile(new URL('../sw.js', import.meta.url), 'utf8'), context);
  for (const url of [base, base + '?callback=oauth', base + 'data/questions.json']) {
    let promise;
    listeners.fetch({ request: new Request(url), respondWith: p => { promise = p; } });
    assert.ok((await promise).ok);
  }
  for (const request of [new Request('https://example.com/'), new Request(base + 'auth/v1/user'), new Request(base + 'rest/v1/m3_progress'), new Request(base + 'index.html?m3-offline-download=v2'), new Request(base + 'index.html', { cache: 'no-store' }), new Request(base, { method: 'POST' })]) {
    let intercepted = false;
    listeners.fetch({ request, respondWith() { intercepted = true; } });
    assert.equal(intercepted, false);
  }
});
test('un worker nuevo conserva la copia anterior aunque se active al cerrar todas las pestañas', async () => {
  const caches = fakeCaches();
  await preparePack(manifest, { caches, fetch: get, base });
  await activatePack(manifest, caches, base);
  const next = { ...manifest, revision: 'next', files: [entry('index.html', 'next-home')] };
  const listeners = {};
  const context = { URL, caches, fetch: async () => { throw Error('sin red'); }, importScripts() {},
    self: { M3_OFFLINE_MANIFEST: next, location: { origin: 'https://m3.test' }, registration: { scope: base }, addEventListener: (name, handler) => { listeners[name] = handler; } } };
  vm.runInNewContext(await readFile(new URL('../sw.js', import.meta.url), 'utf8'), context);
  async function request(url) {
    let promise;
    listeners.fetch({ request: new Request(url), respondWith: p => { promise = p; } });
    return (await promise).text();
  }
  assert.equal(await request(base), 'home');
  assert.equal(await request(base + 'data/laws/ce.html'), 'law');
  assert.equal((await preparePack(next, { caches, fetch: async () => { throw Error('sin red'); }, base })).ready, false);
  assert.equal((await activePack(caches, base)).revision, manifest.revision);
  assert.equal(await request(base), 'home');
  await preparePack(next, { caches, fetch: async () => new Response('next-home'), base });
  await activatePack(next, caches, base);
  assert.equal(await request(base), 'next-home');
});
