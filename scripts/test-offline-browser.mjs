// QA aislada: Auth y la nube son simulados. Nunca usa cuentas ni progreso real.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dependency = process.env.M3_PLAYWRIGHT_MODULE;
const { chromium } = await import(dependency ? pathToFileURL(dependency).href : 'playwright');
let nextRelease = false;
const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const filename = path.resolve(root, relative);
    if (!filename.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    let body = await readFile(filename);
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }[path.extname(filename)] || 'text/plain';
    if (nextRelease && relative === 'sw.js') body = Buffer.from(body + '\n/* QA: siguiente publicación */');
    if (nextRelease && relative === 'styles/app.css') {
      body = Buffer.from('/* QA: segunda versión */\n' + body);
      console.log('QA CSS servido', body.length, createHash('sha256').update(body).digest('hex'));
    }
    if (nextRelease && relative === 'offline-manifest.js') {
      const manifest = JSON.parse(body.toString().split('self.M3_OFFLINE_MANIFEST = ')[1].slice(0, -2));
      manifest.revision += '-qa-next';
      const css = Buffer.from(('/* QA: segunda versión */\n' + await readFile(path.join(root, 'styles/app.css'), 'utf8')).replace(/\r\n?/g, '\n'));
      const entry = manifest.files.find(entry => entry.path === 'styles/app.css');
      entry.bytes = css.length; entry.sha256 = createHash('sha256').update(css).digest('hex');
      console.log('QA CSS esperado', entry.bytes, entry.sha256);
      body = Buffer.from('self.M3_OFFLINE_MANIFEST = ' + JSON.stringify(manifest) + ';\n');
    }
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(body);
  } catch { response.writeHead(404).end(); }
});
const origin = 'http://localhost:4187';
let browser, page;
async function expandOffline() {
  if (await page.locator('#offline-toggle').getAttribute('aria-expanded') === 'false') await page.locator('#offline-toggle').click();
}
try {
  await new Promise((resolve, reject) => { server.listen(4187, resolve); server.once('error', reject); });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'mariahernandezvega@gmail.com', aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const exp = Math.floor(Date.now() / 1000) + 86400;
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp, aud: 'authenticated', role: 'authenticated' })}.test-signature`;
  let remote = { completedTopics: [], completedUnits: [], readUnits: ['U01'], answered: 0, correct: 0, updatedAt: '2026-01-01T00:00:00Z' };
  await context.route('https://wqrmwhiyzcvioqobsqem.supabase.co/**', async route => {
    const request = route.request();
    const url = request.url();
    if (url.includes('/auth/v1/user')) return route.fulfill({ json: user });
    if (url.includes('/rest/v1/m3_progress')) {
      if (request.method() === 'POST') { remote = request.postDataJSON().progress; return route.fulfill({ status: 204 }); }
      return route.fulfill({ json: { progress: remote } });
    }
    return route.fulfill({ status: 400, json: { error: 'QA: endpoint no previsto' } });
  });
  await context.addInitScript(({ user, token, exp }) => {
    if (!localStorage.getItem('qa-initialized')) {
      localStorage.setItem('sb-wqrmwhiyzcvioqobsqem-auth-token', JSON.stringify({ access_token: token, token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: 'qa-only', user }));
      localStorage.setItem('qa-initialized', 'true');
    }
  }, { user, token, exp });
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') console.log('Browser:', message.text().slice(0, 300)); });
  await page.goto(origin);
  await page.locator('[data-screen="home"]').waitFor({ state: 'visible' });
  await page.getByText('Disponible sin conexión', { exact: true }).waitFor({ timeout: 90000 });
  assert.equal(await page.locator('#offline-toggle').getAttribute('aria-expanded'), 'false');
  // Acceso excepcional con un usuario sin mundos aprobados: solo lectura y test prioritarios.
  const priorProgress = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')));
  await page.locator('[data-priority-unit="U09"]').click();
  assert.equal(await page.locator('#unit-list .story-unit').count(), 19);
  assert.equal(await page.locator('#unit-list .story-unit.is-locked').count(), 0);
  assert.equal(await page.locator('#unit-list [data-mark-reading-item]:disabled').count(), 0);
  // Corte del tribunal: visible como excluido, no lectura obligatoria ni examen.
  await page.locator('[data-toggle-unit="U04"]').click();
  const excludedCard = page.locator('[data-story-unit="U04"] .unit-law-link').filter({ has: page.locator('[data-story-law-open="rd-607-2026"]') });
  assert.ok((await excludedCard.innerText()).includes('NO ENTRA'));
  assert.equal(await excludedCard.locator('[data-mark-reading-item]').count(), 0);
  await excludedCard.locator('[data-story-law-open]').click();
  await page.locator('#law-page-content').getByText('Cargando texto jurídico…', { exact: true }).waitFor({ state: 'hidden' });
  assert.ok((await page.locator('#law-page-content').innerText()).includes('NO ENTRA'));
  await mkdir(path.join(root, 'tmp/offline-qa'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'tmp/offline-qa/artistas-no-entra.png'), fullPage: false });
  await page.locator('#law-page-content [data-law-id="rd-1435-1985"]').click();
  await page.locator('#law-reference-modal').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.getElementById('law-reference-body')?.innerText.includes('cualquiera que sea su modalidad y duración'));
  assert.equal(await page.locator('#law-reference-body #rd-1435-1985-da').count(), 1);
  await page.locator('#law-reference-close').click();
  await page.locator('#law-back-catalog').click();
  assert.equal(await page.locator('[data-story-topic="especifico-11"]').isEnabled(), true);
  await page.locator('[data-story-unit="U09"] [data-story-law-open="ley-10-2015"]').click();
  await page.locator('#law-page-content').getByText('Cargando texto jurídico…', { exact: true }).waitFor({ state: 'hidden' });
  assert.ok((await page.locator('#law-page-content').innerText()).includes('Concepto de patrimonio cultural inmaterial'));
  await page.locator('#law-back-catalog').click();
  await page.locator('[data-priority-unit="U14"]').click();
  assert.equal(await page.locator('[data-story-topic="especifico-28"]').isEnabled(), true);
  assert.equal(await page.locator('[data-story-topic="especifico-26"]').isEnabled(), false);
  await page.locator('[data-story-unit="U14"] [data-story-law-open="rdleg-1-1996"]').click();
  await page.locator('#law-page-content').getByText('Cargando texto jurídico…', { exact: true }).waitFor({ state: 'hidden' });
  assert.ok((await page.locator('#law-page-content').innerText()).includes('Duración y cómputo'));
  assert.ok((await page.locator('#law-page-content').innerText()).includes('Requisitos de las entidades de gestión'));
  assert.ok((await page.locator('#law-page-content').innerText()).includes('Ruta de lectura por bloques'));
  assert.ok((await page.locator('#law-page-content [id="rdleg-1-1996-a74"]').innerText()).includes('representar o ejecutar públicamente'));
  await page.locator('#law-back-catalog').click();
  await page.locator('[data-story-unit="U14"] [data-story-doc-open="src-estudio-financiacion-pi"]').click();
  await page.locator('#study-page-content').getByText('Cargando documento…', { exact: true }).waitFor({ state: 'hidden' });
  for (const id of ['pi-ficha-plazos', 'pi-ficha-derechos', 'pi-contratos-culturales']) assert.equal(await page.locator(`#study-page-content #${id}`).count(), 1);
  assert.ok((await page.locator('#study-page-content').innerText()).includes('No depende de haber sufrido exilio'));
  await page.locator('#back-home-study').click();
  const afterPriority = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')));
  for (const key of ['completedTopics', 'completedUnits', 'readUnits', 'readItems']) assert.deepEqual(afterPriority[key], priorProgress[key]);
  // Los refuerzos se generan realmente con las nuevas longitudes en la interfaz.
  for (const [unit, topic, count] of [['U09', 'especifico-11', 12], ['U14', 'especifico-28', 18]]) {
    await page.locator('#app-home-link').click();
    await page.locator(`[data-priority-unit="${unit}"]`).click();
    await page.locator(`[data-story-topic="${topic}"]`).click();
    assert.equal(await page.locator('#question-count').innerText(), `1 / ${count}`);
    const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')).activeSession.questionIds);
    assert.equal(ids.length, count);
    await page.locator('[data-start-history-test]').click();
    assert.equal(await page.locator('#options [data-option]').count(), 4);
    assert.ok((await page.locator('#question-text').innerText()).length > 20);
    await page.locator('#pause-session').click();
    await page.locator('#discard-session').click();
  }
  const afterPreview = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')));
  for (const key of ['completedTopics', 'completedUnits', 'readUnits', 'readItems', 'answered', 'correct']) assert.deepEqual(afterPreview[key], priorProgress[key]);
  // Elegir otro mundo y registrar sus lecturas no aprueba los anteriores ni sus tests.
  await page.locator('[data-home-action="story"]').first().click();
  await page.locator('[data-toggle-unit="U05"]').click();
  assert.equal(await page.locator('[data-story-topic="comun-11"]').isEnabled(), false);
  const pendingReading = page.locator('[data-story-unit="U05"] [data-mark-reading-item][aria-pressed="false"]');
  while (await pendingReading.count()) await pendingReading.first().click();
  assert.equal(await page.locator('[data-story-topic="comun-11"]').isEnabled(), true);
  assert.equal(await page.locator('[data-story-topic="comun-12"]').isEnabled(), false);
  const afterReading = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')));
  for (const key of ['completedTopics', 'completedUnits', 'answered', 'correct']) assert.deepEqual(afterReading[key], priorProgress[key]);
  assert.ok(afterReading.readItems.some(id => id.startsWith('U05:')));
  await page.locator('#app-home-link').click();
  await page.locator('[data-priority-practical]').click();
  await page.locator('#study-page-content').getByText('Cargando documento…', { exact: true }).waitFor({ state: 'hidden' });
  assert.ok((await page.locator('#study-page-content').innerText()).includes('Ocho tareas'));
  assert.ok((await page.locator('#study-page-content').innerText()).includes('Propuesta de resolución razonada'));
  await page.locator('#back-home-study').click();
  assert.equal(await page.locator('#offline-details').isVisible(), false);
  assert.ok((await page.locator('#offline-panel').boundingBox()).height <= 100);
  await expandOffline();
  await page.getByRole('button', { name: 'Comprobar descarga', exact: true }).click();
  await page.locator('#offline-download').waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.getElementById('offline-download').disabled);
  assert.match(await page.locator('#offline-check').innerText(), /Integridad verificada: (\d+)\/\1 archivos/);
  await page.locator('#offline-toggle').click();
  assert.equal(await page.locator('#offline-details').isVisible(), false);
  await page.locator('#offline-dismiss').click();
  assert.equal(await page.locator('#offline-panel').isVisible(), false);
  await page.reload();
  await page.getByText('Disponible sin conexión', { exact: true }).waitFor();
  assert.equal(await page.locator('#offline-panel').isVisible(), true);
  assert.equal(await page.locator('#offline-toggle').getAttribute('aria-expanded'), 'false');
  if (process.env.M3_QA_UPDATE_ONLY || process.env.M3_QA_CLOSE_BEFORE_UPDATE) {
    nextRelease = true;
    await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); });
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
    if (process.env.M3_QA_CLOSE_BEFORE_UPDATE) {
      await context.setOffline(true);
      await page.close();
      page = await context.newPage();
      await page.goto(origin);
      await page.locator('[data-screen="home"]').waitFor({ state: 'visible' });
      await page.getByText('Disponible sin conexión · actualización pendiente', { exact: true }).waitFor();
      await context.setOffline(false);
    }
    await expandOffline();
    await page.getByRole('button', { name: 'Actualizar descarga', exact: true }).click();
    await page.getByText('Disponible sin conexión', { exact: true }).waitFor({ timeout: 25000 });
    console.log(process.env.M3_QA_CLOSE_BEFORE_UPDATE ? 'QA cerrar con actualización pendiente, reabrir offline y actualizar después: OK' : 'QA actualización rápida: OK');
    await browser.close(); server.closeAllConnections(); server.close(); process.exit(0);
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.setViewportSize({ width: 320, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.setViewportSize({ width: 390, height: 844 });
  await mkdir(path.join(root, 'tmp/offline-qa'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'tmp/offline-qa/portada-movil.png'), fullPage: false });
  await context.setOffline(true);
  await page.close();
  page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin);
  await page.locator('[data-screen="home"]').waitFor({ state: 'visible' });
  await page.getByText('Disponible sin conexión', { exact: true }).waitFor();
  await page.locator('[data-home-action="story"]').first().click();
  await page.locator('[data-toggle-unit="U05"]').click();
  assert.equal(await page.locator('[data-story-topic="comun-11"]').isEnabled(), true);
  await page.locator('[data-story-unit="U05"] [data-story-law-open="rdleg-5-2015"]').click();
  await page.locator('#law-page-content').getByText('Cargando texto jurídico…', { exact: true }).waitFor({ state: 'hidden' });
  assert.ok((await page.locator('#law-page-content').innerText()).length > 1000);
  await page.locator('#law-back-catalog').click();
  await page.locator('[data-story-unit="U01"] [data-story-law-open="ce-1978"]').click();
  await page.locator('#law-page-content').getByText('Cargando texto jurídico…', { exact: true }).waitFor({ state: 'hidden' });
  assert.ok((await page.locator('#law-page-content').innerText()).length > 1000);
  assert.ok(!(await page.locator('#law-page-content').innerText()).includes('No se pudo cargar'));
  await page.locator('#law-back-catalog').click();
  const topicButton = '[data-story-topic="comun-01"]';
  await page.locator(topicButton).click();
  await page.locator('[data-start-history-test]').click();
  const firstIds = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')).activeSession.questionIds);
  const questions = JSON.parse(await readFile(path.join(root, 'data/questions.json'), 'utf8'));
  const byId = new Map(questions.map(q => [q.id, q]));
  async function failQuiz() {
    while (await page.locator('[data-screen="quiz"]').isVisible()) {
      const current = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('skeleton_progress_v1')); return p.activeSession.questionIds[p.activeSession.index]; });
      const wrong = byId.get(current).options.find(option => option.id !== byId.get(current).correctOptionId);
      await page.locator(`[data-option="${wrong.id}"]`).click();
      await page.locator('#next').click();
    }
  }
  await failQuiz();
  assert.equal(await page.locator('[data-screen="result"]').isVisible(), true);
  await page.locator('#retry-result').click();
  const secondIds = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')).activeSession.questionIds);
  assert.notDeepEqual(firstIds.slice().sort(), secondIds.slice().sort());
  await page.locator('[data-start-history-test]').click();
  // Suspender, cerrar y volver a continuar el mismo test sin red.
  const current = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')).activeSession.questionIds[0]);
  const wrong = byId.get(current).options.find(option => option.id !== byId.get(current).correctOptionId);
  await page.locator(`[data-option="${wrong.id}"]`).click();
  await page.close();
  page = await context.newPage();
  await page.goto(origin);
  await page.locator('#resume-session').waitFor({ state: 'visible' });
  await page.locator('#resume-session').click();
  assert.equal(await page.locator('#feedback').isVisible(), true);
  await page.locator('#next').click();
  await failQuiz();
  await page.locator('#retry-result').click();
  await page.locator('[data-start-history-test]').click();
  await failQuiz();
  await page.locator('#story-result-defer [data-defer-mode]').click();
  assert.equal(await page.locator('[data-story-topic="comun-02"]').isEnabled(), true);
  const pending = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')));
  assert.equal(pending.completedTopics.includes('comun-01'), false);
  assert.equal(pending.deferredTests['historia-tema:comun-01'], true);
  assert.notEqual(pending._localRevision, pending._syncedRevision);
  await page.screenshot({ path: path.join(root, 'tmp/offline-qa/historia-pendiente.png'), fullPage: true });
  // La nube deliberadamente antigua no debe pisar los tres intentos locales.
  remote = { completedTopics: [], completedUnits: [], answered: 0, updatedAt: '2026-01-01T00:00:00Z' };
  await context.setOffline(false);
  await page.waitForFunction(() => { const p = JSON.parse(localStorage.getItem('skeleton_progress_v1')); return p._localRevision === p._syncedRevision; }, { timeout: 30000 });
  assert.ok(remote.answered >= pending.answered);
  assert.equal(remote.deferredTests['historia-tema:comun-01'], true);
  // Una actualización no interrumpe un test y solo se aplica desde portada.
  await page.locator('[data-story-topic="comun-02"]').click();
  const savedIds = await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')).activeSession.questionIds);
  nextRelease = true;
  await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); });
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  assert.equal(await page.locator('[data-screen="quiz"]').isVisible(), true);
  await page.locator('[data-start-history-test]').click();
  await page.locator('#pause-session').click();
  await expandOffline();
  await page.getByRole('button', { name: 'Actualizar descarga', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Actualizar descarga', exact: true }).click();
  await page.waitForFunction(async () => { const reg = await navigator.serviceWorker.getRegistration(); return !reg.waiting; });
  await page.getByText('Disponible sin conexión', { exact: true }).waitFor({ timeout: 30000 });
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('skeleton_progress_v1')).activeSession.questionIds), savedIds);
  assert.equal(await page.evaluate(async () => { const names = await caches.keys(); return names.some(name => name.endsWith('-qa-next')); }), true);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#resume-session').waitFor({ state: 'visible' });
  await page.locator('#resume-session').click();
  assert.equal(await page.locator('[data-screen="quiz"]').isVisible(), true);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ok: true, checked: ['19 mundos con lecturas abiertas sin aprobados ficticios', 'leer otro mundo sin superar anteriores y conservar requisitos internos de tests', 'lecturas y acceso conservados offline', 'panel contraído de menos de 100px', 'desplegar y comprobar integridad', 'ocultar hasta recargar sin borrar descarga', 'portada móvil sin desbordamiento a 320 y 390px', 'descarga completa', 'cerrar y reabrir sin red', 'leer legislación offline', 'tres tests y reintentos distintos', 'continuar test offline tras cerrar', 'aplazar sin aprobar y desbloquear siguiente', 'sincronizar sin perder avances', 'actualizar desde portada sin interrumpir el test ni perderlo', 'reabrir offline la actualización'], answersPreserved: remote.answered }));
} catch (error) {
  console.error(await page?.evaluate(async () => {
    const response = await fetch('styles/app.css', { cache: 'no-store' });
    const css = await response.text();
    const reg = await navigator.serviceWorker.getRegistration();
    const manifests = [];
    for (const worker of [reg?.active, reg?.waiting].filter(Boolean)) {
      const value = await new Promise(resolve => { const ch = new MessageChannel(); ch.port1.onmessage = event => resolve(event.data); worker.postMessage({ type: 'MANIFEST' }, [ch.port2]); });
      manifests.push({ revision: value.revision, css: value.files.find(entry => entry.path === 'styles/app.css') });
    }
    return { cssStart: css.slice(0, 70), bytes: new TextEncoder().encode(css).length, manifests };
  }).catch(() => null));
  console.error((await page?.locator('body').innerText().catch(() => '') || '').slice(0, 2500));
  if (page) {
    await mkdir(path.join(root, 'tmp/offline-qa'), { recursive: true });
    await page.screenshot({ path: path.join(root, 'tmp/offline-qa/fallo.png'), fullPage: false }).catch(() => {});
  }
  throw error;
} finally { await browser?.close(); server.closeAllConnections(); server.close(); }
