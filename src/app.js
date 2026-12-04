import { loadContent, sampleQuestions } from './questions.js';
import { countFreePracticeQuestions } from './questions.js';
import { examScore, penaltyFraction } from './scoring.js';
import { progressStore } from './progress-store.js';
import { allowedEmail, getInitialSession, loadCloudProgress, onAuthStateChange, saveCloudProgress, sendMagicLink, signOut, offlineUser, rememberOfflineUser } from './supabase-client.js';
import { initOffline } from './offline-client.js';
import { lawExcludedFromTest, requiredReadingItems } from './legal-scope.js';
import { canDefer, deferStoryTest, recordStoryResult, storyKey, topicCleared, unitCleared, priorityTopics, sequenceUnlocked, unitAccessible, readingAccessOpen } from './story-progress.js';

const state = {
  content: null,
  progress: progressStore.load(),
  mode: null,
  topicId: null,
  unitId: null,
  examType: 'aleatorio',
  questions: [],
  responses: [],
  sessionNotice: '',
  freeFilters: {},
  reviewKind: 'inteligente',
  auth: { user: null, email: '', cloudEnabled: false, error: null },
  index: 0,
  correct: 0,
  answered: 0,
  blank: 0,
  expandedUnits: new Set(),
  storyExpansionInitialized: false,
  quizIntroPending: false
};

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;'
})[character]);
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const THEME_STORAGE_KEY = 'm3-theme-preference';
const THEME_LABELS = {
  system: 'Sistema',
  light: 'Blanco',
  dark: 'Negro'
};
const THEME_COLORS = {
  light: '#f5efe4',
  dark: '#101318'
};
const THEME_PREFERENCES = ['system', 'light', 'dark'];
const READER_FONT_KEY = 'm3-reader-font-step';

let cloudSaveTimer = null;
let practicalTimer = null;
let cloudSaveInFlight = null;
let offlineController = null;

function setupOffline() {
  offlineController ||= initOffline({ progressStore, authorized: () => !!state.auth.user,
    canReopen: () => !!offlineUser(), prepareAccess: rememberOfflineUser,
    beforeUpdate: () => { if (state.questions.length && !document.querySelector('[data-screen="quiz"]').hidden) persistActiveSession(); }
  });
  offlineController.start();
}

function loadThemePreference() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) || 'system';
    return THEME_PREFERENCES.includes(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function saveThemePreference(preference) {
  try {
    if (preference === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Si el navegador bloquea localStorage, el tema sigue funcionando durante la sesión.
  }
}

let themePreference = loadThemePreference();

function getReaderFontStep() {
  try {
    const value = Number.parseInt(localStorage.getItem(READER_FONT_KEY) || '0', 10);
    return Number.isFinite(value) ? Math.max(-4, Math.min(8, value)) : 0;
  } catch {
    return 0;
  }
}

function applyReaderFont() {
  const step = getReaderFontStep();
  document.documentElement.style.setProperty('--m3-reader-font-step', String(step));
  document.documentElement.dataset.readerFontStep = String(step);
}

function adjustReaderFont(delta) {
  const next = Math.max(-4, Math.min(8, getReaderFontStep() + Number(delta || 0)));
  try {
    localStorage.setItem(READER_FONT_KEY, String(next));
  } catch {
    // Si localStorage no está disponible, el tamaño sigue funcionando durante esta carga.
  }
  applyReaderFont();
}

function systemPrefersDark() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

function effectiveTheme(preference = themePreference) {
  return preference === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : preference;
}

function applyTheme(preference = themePreference) {
  const theme = effectiveTheme(preference);
  document.documentElement.dataset.colorTheme = theme;
  document.documentElement.dataset.themePreference = preference;
  const meta = $('#theme-color');
  if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  const toggle = $('#theme-toggle');
  if (toggle) {
    toggle.textContent = '◐';
    toggle.title = `Tema actual: ${THEME_LABELS[preference]}. Tocar para cambiar.`;
    toggle.setAttribute('aria-label', `Cambiar tema de color. Tema actual: ${THEME_LABELS[preference]}.`);
  }
}

function cycleThemePreference() {
  themePreference = THEME_PREFERENCES[(THEME_PREFERENCES.indexOf(themePreference) + 1) % THEME_PREFERENCES.length];
  saveThemePreference(themePreference);
  applyTheme(themePreference);
}

function renderSessionUser() {
  const user = $('#session-user');
  const logout = $('#sign-out');
  if (!user || !logout) return;
  user.textContent = state.auth.email || '';
  user.hidden = !state.auth.user;
  logout.hidden = !state.auth.user;
}

function scheduleCloudSave(progress) {
  if (!state.auth.user) return;
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(() => hydrateCloudProgress(state.auth.user, false), 350);
}

async function hydrateCloudProgress(user, restore = true) {
  if (!user || navigator.onLine === false || cloudSaveInFlight) return;
  cloudSaveInFlight = (async () => {
    try {
      if (restore) {
        const remoteProgress = await loadCloudProgress(user.id);
        if (state.auth.user?.id !== user.id) return;
        state.progress = progressStore.reconcile(remoteProgress);
      }
      let local = progressStore.load();
      if (!local._localRevision) local = progressStore.save(local);
      // Un único envío en vuelo; siempre se toma la copia local más reciente.
      if (progressStore.isPending()) {
        await saveCloudProgress(user.id, local);
        progressStore.markSynced(local._localRevision);
      }
      state.auth.cloudEnabled = true;
      state.auth.error = null;
      state.progress = progressStore.load();
      if (state.content) { renderProgress(); if (!document.querySelector('[data-screen="home"]').hidden) renderStory(); }
    } catch (error) {
      state.auth.cloudEnabled = false;
      state.auth.error = error;
      // Se conserva el callback: recuperar cobertura o volver a abrir reintenta.
    }
  })();
  await cloudSaveInFlight;
  cloudSaveInFlight = null;
  if (state.auth.cloudEnabled && progressStore.isPending()) scheduleCloudSave();
}

async function acceptAuthSession(session) {
  const previousId = state.auth.user?.id;
  const candidate = session?.user || offlineUser();
  state.auth.user = candidate?.email === allowedEmail ? candidate : null;
  state.auth.email = state.auth.user?.email || '';
  if (state.auth.user) {
    progressStore.setRemoteSync(scheduleCloudSave);
    if (navigator.onLine !== false) {
      hydrateCloudProgress(state.auth.user);
      rememberOfflineUser().catch(() => {});
    }
  }
  else {
    state.auth.cloudEnabled = false;
    progressStore.setRemoteSync(null);
  }
  renderSessionUser();
  if (state.content && state.auth.user) {
    renderProgress();
    renderStory();
    if (!previousId) show('home');
    setupOffline();
  }
}

async function initAuth() {
  const { session, error } = await getInitialSession();
  state.auth.error = error || null;
  await acceptAuthSession(session);
  onAuthStateChange((_event, nextSession) => {
    // No esperamos llamadas Auth dentro de su propio callback (evita bloqueos).
    setTimeout(() => {
      acceptAuthSession(nextSession);
      if (!state.auth.user && state.content) show('auth');
    }, 0);
  });
}

window.addEventListener('online', () => { if (state.auth.user) hydrateCloudProgress(state.auth.user); });
window.addEventListener('focus', () => { if (state.auth.user) hydrateCloudProgress(state.auth.user); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.auth.user) hydrateCloudProgress(state.auth.user);
});
setInterval(() => { if (state.auth.user && progressStore.isPending()) hydrateCloudProgress(state.auth.user, false); }, 30000);

function sessionLabel(session) {
  if (!session) return '';
  if (session.mode === 'examen') return session.examType === 'historico' ? 'examen histórico' : 'examen aleatorio';
  if (session.mode === 'historia-tema') return 'test de Historia';
  if (session.mode === 'historia-unidad') return 'cuestionario final de Historia';
  if (session.mode === 'repaso') return 'repaso';
  return 'práctica libre';
}

function activeSessionSnapshot() {
  return {
    mode: state.mode,
    topicId: state.topicId,
    unitId: state.unitId,
    examType: state.examType,
    questionIds: state.questions.map(question => question.id),
    responses: state.responses,
    index: state.index,
    correct: state.correct,
    answered: state.answered,
    blank: state.blank,
    sessionNotice: state.sessionNotice,
    freeFilters: state.freeFilters,
    updatedAt: new Date().toISOString()
  };
}

function persistActiveSession() {
  if (!state.questions.length || !state.mode) return;
  state.progress.activeSession = activeSessionSnapshot();
  state.progress = progressStore.save(state.progress);
  renderResumeControl();
}

function clearActiveSession() {
  state.progress.activeSession = null;
  state.progress = progressStore.save(state.progress);
  renderResumeControl();
}

function renderResumeControl() {
  const button = $('#resume-session');
  const discard = $('#discard-session');
  const session = state.progress?.activeSession;
  if (!button) return;
  button.hidden = !session?.questionIds?.length;
  if (discard) discard.hidden = !session?.questionIds?.length;
  if (session?.questionIds?.length) {
    const answered = session.responses?.filter(Boolean).length || 0;
    button.textContent = `Continuar ${sessionLabel(session)} (${answered}/${session.questionIds.length})`;
  }
}

function reviewCandidates() {
  const stats = state.progress.questionStats || {};
  const doubtful = new Set(state.progress.doubtfulQuestionIds || []);
  const saved = new Set(state.progress.savedQuestionIds || []);
  const now = Date.now();
  const active = state.content.questions.filter(question => question.active === true || (question.active !== false && question.origin?.historical !== true));
  return active
    .filter(question => {
      const item = stats[question.id] || {};
      const legacyPending = !item.dueAt && (Number(item.incorrect) > 0 || Number(item.blank) > 0);
      const scheduled = item.dueAt && new Date(item.dueAt).getTime() <= now;
      return legacyPending || scheduled || doubtful.has(question.id) || saved.has(question.id);
    })
    .sort((a, b) => {
      const sa = stats[a.id] || {};
      const sb = stats[b.id] || {};
      const dueA = sa.dueAt ? new Date(sa.dueAt).getTime() : 0;
      const dueB = sb.dueAt ? new Date(sb.dueAt).getTime() : 0;
      if (dueA !== dueB) return dueA - dueB;
      const scoreA = (Number(sa.incorrect) || 0) * 5 + (Number(sa.blank) || 0) * 3 + (doubtful.has(a.id) ? 2 : 0) + (saved.has(a.id) ? 1 : 0);
      const scoreB = (Number(sb.incorrect) || 0) * 5 + (Number(sb.blank) || 0) * 3 + (doubtful.has(b.id) ? 2 : 0) + (saved.has(b.id) ? 1 : 0);
      return scoreB - scoreA;
    });
}

function reviewSummary(candidates) {
  const stats = state.progress.questionStats || {};
  const doubtful = new Set(state.progress.doubtfulQuestionIds || []);
  const saved = new Set(state.progress.savedQuestionIds || []);
  return candidates.reduce((acc, question) => {
    const item = stats[question.id] || {};
    if (Number(item.incorrect) > 0) acc.wrong += 1;
    if (Number(item.blank) > 0) acc.blank += 1;
    if (doubtful.has(question.id)) acc.doubtful += 1;
    if (saved.has(question.id)) acc.saved += 1;
    return acc;
  }, { wrong: 0, blank: 0, doubtful: 0, saved: 0 });
}

function sampleReviewQuestions() {
  const candidates = reviewCandidates();
  const selected = candidates.slice(0, Math.min(10, candidates.length));
  const summary = reviewSummary(candidates);
  return {
    questions: selected,
    notice: candidates.length
      ? `Repaso de hoy: hasta 10 preguntas vencidas. Prioriza ${summary.wrong} fallo(s) y ${summary.blank} blanco(s); después entran ${summary.doubtful} dudosa(s) y ${summary.saved} guardada(s). Las acertadas volverán más adelante.`
      : ''
  };
}

function recordQuestionResponse(question, response) {
  const stats = state.progress.questionStats || {};
  const previous = stats[question.id] || { attempts: 0, correct: 0, incorrect: 0, blank: 0 };
  const now = new Date();
  const next = { ...previous, attempts: (Number(previous.attempts) || 0) + 1, lastAnsweredAt: now.toISOString() };
  if (response.blank) {
    next.blank = (Number(previous.blank) || 0) + 1;
    next.consecutiveCorrect = 0;
    next.lastResult = 'blank';
    next.dueAt = now.toISOString();
  } else if (response.correct) {
    next.correct = (Number(previous.correct) || 0) + 1;
    next.consecutiveCorrect = (Number(previous.consecutiveCorrect) || 0) + 1;
    next.lastResult = 'correct';
    const intervals = [1, 3, 7, 14, 30];
    const days = intervals[Math.min(next.consecutiveCorrect - 1, intervals.length - 1)];
    next.dueAt = new Date(now.getTime() + days * 86400000).toISOString();
  } else {
    next.incorrect = (Number(previous.incorrect) || 0) + 1;
    next.consecutiveCorrect = 0;
    next.lastResult = 'incorrect';
    next.dueAt = now.toISOString();
  }
  state.progress.questionStats = { ...stats, [question.id]: next };
}

function toggleQuestionList(listName, questionId) {
  const current = new Set(state.progress[listName] || []);
  if (current.has(questionId)) current.delete(questionId);
  else current.add(questionId);
  state.progress[listName] = [...current];
  state.progress = progressStore.save(state.progress);
  renderQuestionTools();
}

function toggleReadingItem(unitId, itemId) {
  const key = `${unitId}:${itemId}`;
  const unit = state.content.unitsById?.[unitId];
  const wasRead = unit ? readingItemIsRead(unit, itemId) : (state.progress.readItems || []).includes(key);
  const current = new Set(state.progress.readItems || []);
  if (wasRead) {
    if (unit && state.progress.readUnits.includes(unitId) && !unitHasIndividualReadingProgress(unit)) {
      unitReadingItems(unit)
        .filter(item => item.id !== itemId)
        .forEach(item => current.add(`${unitId}:${item.id}`));
    }
    current.delete(key);
  } else {
    current.add(key);
  }
  state.progress.readItems = [...current];
  if (unit && unitIsRead(unit) && !state.progress.readUnits.includes(unitId)) {
    state.progress.readUnits.push(unitId);
  }
  state.progress = progressStore.save(state.progress);
}

function renderQuestionTools() {
  const question = state.questions[state.index];
  if (!question) return;
  const saved = state.progress.savedQuestionIds.includes(question.id);
  const doubtful = state.progress.doubtfulQuestionIds.includes(question.id);
  const saveLabel = saved ? 'Quitar de guardadas' : 'Guardar pregunta';
  const doubtLabel = doubtful ? 'Quitar marca dudosa' : 'Marcar dudosa';
  $('#save-question').innerHTML = `<span class="question-tool-icon" aria-hidden="true">★</span><span>${saveLabel}</span>`;
  $('#doubt-question').innerHTML = `<span class="question-tool-icon" aria-hidden="true">?</span><span>${doubtLabel}</span>`;
  $('#save-question').title = saveLabel;
  $('#doubt-question').title = doubtLabel;
  $('#save-question').setAttribute('aria-label', saveLabel);
  $('#doubt-question').setAttribute('aria-label', doubtLabel);
  $('#save-question').classList.toggle('is-selected', saved);
  $('#doubt-question').classList.toggle('is-selected', doubtful);
}

function shuffledOptions(options) {
  const result = options.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function show(screen) {
  document.querySelectorAll('[data-screen]').forEach(node => {
    node.hidden = node.dataset.screen !== screen;
  });
}

function orderedUnits() {
  return state.content.studyPlan.units.slice().sort((a, b) => a.order - b.order);
}

function unitIsUnlocked(index) {
  return unitAccessible(state.progress, orderedUnits(), index, state.content.historyReading);
}

function unitReading(unit) {
  return state.content.historyReading?.units?.[unit.id] || { lawIds: [], documentIds: [] };
}

function unitReadingItems(unit) {
  return requiredReadingItems(unitReading(unit), state.content.studyScope);
}

function unitHasIndividualReadingProgress(unit) {
  const prefix = `${unit.id}:`;
  return (state.progress.readItems || []).some(id => id.startsWith(prefix));
}

function readingItemIsRead(unit, itemId) {
  const key = `${unit.id}:${itemId}`;
  if (state.progress.readItems.includes(key)) return true;
  return state.progress.readUnits.includes(unit.id) && !unitHasIndividualReadingProgress(unit);
}

function unitReadingProgress(unit) {
  const items = unitReadingItems(unit);
  const total = items.length;
  const read = total ? items.filter(item => readingItemIsRead(unit, item.id)).length : 0;
  return { read, total };
}

function unitIsRead(unit) {
  const { read, total } = unitReadingProgress(unit);
  return !total || read === total;
}

function unitReadingGatePassed(unit) {
  return unitIsRead(unit) || state.progress.readUnits.includes(unit.id);
}

function allReadingProgress(units = orderedUnits()) {
  return units.reduce((acc, unit) => {
    const progress = unitReadingProgress(unit);
    acc.read += progress.read;
    acc.total += progress.total;
    return acc;
  }, { read: 0, total: 0 });
}

function topicIsUnlocked(unit, unitIndex, topicIndex) {
  if (priorityTopics(state.content.historyReading, unit.id).includes(unit.topicIds[topicIndex])) return true;
  if (!readingAccessOpen(state.content.historyReading) && !sequenceUnlocked(state.progress, orderedUnits(), unitIndex)) return false;
  if (!unitIsUnlocked(unitIndex)) return false;
  if (!unitReadingGatePassed(unit)) return false;
  if (topicIndex === 0) return true;
  return topicCleared(state.progress, unit.topicIds[topicIndex - 1]);
}

function topicQuestionCount(topicId) {
  return (state.content.byTopic[topicId] || [])
    .filter(question => question.active === true || (question.active !== false && question.origin?.historical !== true))
    .length;
}

function storyDeferControl(mode, id) {
  const key = storyKey(mode, id);
  if (state.progress.deferredTests?.[key]) return '<div class="story-defer-note">Pendiente de repaso · te permite avanzar, pero no cuenta como aprobado. Puedes repetirlo cuando quieras.</div>';
  if (!canDefer(state.progress, mode, id)) return '';
  return `<div class="story-defer-note">Tras tres intentos fallidos puedes cambiar de tema y volver más adelante.<button type="button" class="secondary compact-action" data-defer-mode="${escapeHtml(mode)}" data-defer-id="${escapeHtml(id)}">Dejar pendiente y seguir</button></div>`;
}

function unitQuestionCount(unit) {
  return unit.topicIds.reduce((total, topicId) => total + topicQuestionCount(topicId), 0);
}

function topicExamWeight(topicId) {
  return Number(state.content.poolTarget?.byTopic?.[topicId]?.perExam || 0);
}

function unitExamWeight(unit) {
  return unit.topicIds.reduce((total, topicId) => total + topicExamWeight(topicId), 0);
}

function formatExamWeight(value) {
  return `${Number(value || 0).toFixed(2).replace('.', ',')}%`;
}

function sourceExamWeight(predicate) {
  const topicIds = new Set();
  (state.content.questions || []).forEach(question => {
    if ((question.active === true || (question.active !== false && question.origin?.historical !== true)) && predicate(question)) {
      topicIds.add(question.topicId);
    }
  });
  return [...topicIds].reduce((total, topicId) => total + topicExamWeight(topicId), 0);
}

function lawExamWeight(lawId) {
  return sourceExamWeight(question => question.source?.lawId === lawId);
}

function studyDocumentExamWeight(document) {
  if (!document?.file) return 0;
  if (Array.isArray(document.topicIds) && document.topicIds.length) {
    return document.topicIds.reduce((total, topicId) => total + topicExamWeight(topicId), 0);
  }
  const sourcePaths = [document.file, ...(document.relatedFiles || [])]
    .map(file => file.replace(/^data\//, ''));
  return sourceExamWeight(question => sourcePaths.includes(question.source?.file));
}

function unitTopicsCompleted(unit) {
  return unit.topicIds.every(topicId => topicCleared(state.progress, topicId));
}

function unitStatus(unit, index) {
  if (state.progress.completedUnits.includes(unit.id)) return 'completed';
  return unitIsUnlocked(index) ? 'active' : 'locked';
}

function topicLabel(topic) {
  return `${topic.part === 'comun' ? 'Común' : 'Específico'} · Tema ${topic.number}`;
}

function renderGuide() {
  const guide = state.content.orientationGuide;
  $('#guide-title').textContent = guide.title;
  $('#guide-subtitle').textContent = guide.subtitle;
  const distributionRows = orderedUnits().map(unit => `
    <tr>
      <td>${escapeHtml(unit.title)}</td>
      <td>${escapeHtml(unit.weight.toFixed(2).replace('.', ','))}</td>
    </tr>`).join('');
  const sections = guide.sections.map(section => `
    <section class="guide-section" id="guide-${escapeHtml(section.id)}">
      <h3>${escapeHtml(section.title)}</h3>
      ${(section.paragraphs || []).map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}
      ${section.bullets?.length ? `<ul>${section.bullets.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
      ${(section.subsections || []).map(subsection => `
        <div class="guide-subsection">
          <h4>${escapeHtml(subsection.title)}</h4>
          ${(subsection.paragraphs || []).map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}
          ${subsection.bullets?.length ? `<ul>${subsection.bullets.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
        </div>`).join('')}
    </section>`).join('');
  const legalNotices = state.content.editorialRules.rules.map(rule => `
    <article class="guide-legal-notice is-${escapeHtml(rule.severity)}">
      <strong>${escapeHtml(rule.title)}</strong>
      <p>${escapeHtml(rule.summary)}</p>
      <div class="guide-sources">${rule.officialSources.map(source => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a>`).join('')}</div>
    </article>`).join('');
  $('#guide-content').innerHTML = `
    <p class="guide-intro">${escapeHtml(guide.intro)}</p>
    ${sections}
    <section class="guide-section">
      <h3>Distribución utilizada por la app</h3>
      <p>Estos pesos se usan para organizar el recorrido y equilibrar los futuros simulacros.</p>
      <div class="guide-table-wrap"><table><thead><tr><th>Unidad</th><th>Peso</th></tr></thead><tbody>${distributionRows}</tbody></table></div>
    </section>
    <section class="guide-section">
      <h3>Avisos de vigencia</h3>
      ${legalNotices}
    </section>
    <p class="guide-reviewed">Revisada: ${escapeHtml(guide.lastReviewed)}</p>`;
}

const studyDocuments = [
  { id: 'guia-maria', title: 'Guía de orientación', summary: 'Qué oposición es, cómo estudiar y dónde conviene poner el esfuerzo.', file: 'docs/GUIA_MARIA.md', showInStudyCatalog: true },
  { id: 'delimitacion', title: 'Delimitación explícita de la convocatoria', summary: 'Documento interno de control: tema por tema, qué entra y qué no debe ampliarse.', file: 'docs/DELIMITACION_EXPLICITA_CONVOCATORIA.md', showInStudyCatalog: false },
  { id: 'mapa-historia', title: 'Mapa de estudio del modo Historia', summary: 'Documento interno de apoyo: qué se estudia en cada mundo y qué parte es legislación, técnica o editorial.', file: 'docs/MAPA_ESTUDIO_MODO_HISTORIA.md', showInStudyCatalog: false },
  { id: 'readme', title: 'Léeme antes de empezar', summary: 'Qué contiene la app, cómo avanzar y cómo interpretar los resultados.', file: 'docs/LEEME.md', showInStudyCatalog: true },
  { id: 'practico', title: 'Supuesto práctico', summary: 'Qué pidió el tribunal en supuestos reales y cómo entrenar respuestas escritas.', file: 'docs/practico_dossier_estudio.md', showInStudyCatalog: true },
  { id: 'practico-patrimonio-derechos', title: 'Nuevo · Patrimonio y derechos', summary: 'Supuesto completo de entrenamiento: ocho tareas, resolución razonada y ocho variantes.', file: 'docs/SUPUESTO_PATRIMONIO_DERECHOS.md', showInStudyCatalog: true },
  { id: 'practico-zarzuela-2022', title: 'Zarzuela 2022 · análisis del supuesto real', summary: 'El caso de La Gatita, los planos, los dos incidentes y cómo responderlos.', file: 'docs/supuesto_real_2022_analisis.md', showInStudyCatalog: true },
  { id: 'formato', title: 'Cómo es el examen', summary: 'Formato, puntuación, penalización y estrategia de respuesta.', file: 'docs/FORMATO_EXAMEN.md', showInStudyCatalog: true },
  { id: 'fuentes', title: 'Guía de fuentes no legislativas', summary: 'Documento interno de criterio: cómo usar fuentes largas sin convertirlas en deberes de lectura.', file: 'docs/FUENTES_SIN_CORPUS.md', showInStudyCatalog: false },
  { id: 'auditoria-fuentes', title: 'Auditoría de fuentes no legislativas', summary: 'Documento interno de revisión editorial y trazabilidad.', file: 'docs/AUDITORIA_FUENTES_NO_LEGISLATIVAS.md', showInStudyCatalog: false },
  { id: 'tecnico', title: 'Fuentes técnicas del INAEM', summary: 'Documento interno de respaldo sobre cualificaciones y estándares profesionales.', file: 'docs/FUENTE_TEMARIOS_TECNICOS_M1.md', showInStudyCatalog: false }
];

const studyCategories = [
  { id: 'readme', icon: '?', title: 'Léeme', summary: 'Orientación rápida para empezar a estudiar.' },
  { id: 'practico', icon: '◆', title: 'Supuesto práctico', summary: 'Análisis de supuestos reales, protocolos y entrenamiento escrito.' },
  { id: 'examen', icon: '✓', title: 'Examen y estrategia', summary: 'Formato, puntuación y cómo organizar el estudio.' },
  { id: 'fuentes', icon: '▤', title: 'Fuentes y temario', summary: 'Fichas breves para estudiar lo que no procede de una ley.' }
];
let activeStudyCategory = 'practico';
const documentCategory = documentId => ({ 'guia-maria': 'readme', readme: 'readme', practico: 'practico', 'practico-patrimonio-derechos': 'practico', 'practico-zarzuela-2022': 'practico', formato: 'examen', fuentes: 'fuentes', 'auditoria-fuentes': 'fuentes', tecnico: 'fuentes', delimitacion: 'fuentes', 'mapa-historia': 'fuentes', 'm1-cuestionarios': 'oficial' }[documentId] || 'fuentes');
studyDocuments.push({ id: 'm1-cuestionarios', title: 'Cuestionarios técnicos M1 Cultura', summary: 'Documento interno de calibración técnica. No sustituye el temario M3.', file: 'docs/CUESTIONARIOS_M1_CULTURA.md', showInStudyCatalog: false });
let activeLawId = null;
let activeLawAnchorId = null;
let lawReturnToStory = false;
let lawShowFullText = false;
let lawReferencePreviousFocus = null;
let studyTocCleanup = null;
let lawSectionCleanup = null;
let lawModalSectionCleanup = null;

function allStudyDocuments() {
  return [...studyDocuments, ...(state.content?.studySources?.documents || [])];
}

function studyDocumentById(documentId) {
  return allStudyDocuments().find(item => item.id === documentId);
}

function studyDocumentByFile(file) {
  const cleanFile = String(file || '').split('#')[0];
  return allStudyDocuments().find(item => item.file === cleanFile);
}

function studyDocumentCategory(documentId) {
  const document = studyDocumentById(documentId);
  return document?.category || documentCategory(documentId);
}

function studyDocumentTypeLabel(document) {
  if (document?.kind === 'study-guide') return 'Ficha de estudio';
  if (document?.kind === 'source') return 'Fuente';
  if (document?.kind === 'official') return 'Material oficial';
  if (document?.kind === 'practical') return 'Práctico';
  return 'Guía';
}

function studyDocumentActionLabel(document) {
  if (document?.kind === 'study-guide') return 'Abrir ficha completa';
  if (document?.kind === 'source') return 'Abrir fuente';
  if (document?.kind === 'practical') return 'Abrir guía';
  return 'Leer ahora';
}

function studyStatus(statusId) {
  const fallback = state.content.studyScope?.statuses?.study || { label: 'Estudiar', tone: 'study', description: 'Material principal del temario.' };
  return state.content.studyScope?.statuses?.[statusId] || fallback;
}

function lawStudyScope(lawId) {
  const status = state.content.studyScope?.laws?.[lawId] || {};
  return {
    status: status.status || state.content.studyScope?.defaultLawStatus || 'study',
    study: status.study || studyStatus(status.status || 'study').description
  };
}

function documentStudyScope(documentId) {
  const document = studyDocumentById(documentId);
  const status = state.content.studyScope?.documents?.[documentId] || {};
  const fallbackStatus = document?.kind === 'study-guide'
    ? 'study'
    : state.content.studyScope?.defaultDocumentStatus || 'support';
  return {
    status: status.status || fallbackStatus,
    study: status.study || studyStatus(status.status || fallbackStatus).description
  };
}

function unitStudyScope(unitId) {
  const status = state.content.studyScope?.units?.[unitId] || {};
  return {
    status: status.status || 'study',
    study: status.study || studyStatus(status.status || 'study').description
  };
}

function unitStudyPlainGuide(unit, reading) {
  const scope = unitStudyScope(unit.id);
  const hasLaws = Boolean(reading?.lawIds?.length);
  const hasDocs = Boolean(reading?.documentIds?.length);
  const status = scope.status;
  const study = scope.study;
  const sourceText = hasLaws && hasDocs
    ? 'Lee primero las normas marcadas y completa con las guías del mundo.'
    : hasLaws
      ? 'Lee las normas marcadas; si una está recortada, basta con la versión de estudio.'
      : 'Estudia las fuentes y guías: aquí no hay una ley que memorizar de principio a fin.';
  const avoidText = status === 'partial'
    ? 'No leas todo como si fuera temario íntegro: quédate con los apartados señalados y las preguntas ancladas.'
    : status === 'support'
      ? 'No busques artículos donde no los hay: aquí importan vocabulario, conceptos y hechos verificables.'
      : status === 'context' || status === 'low'
        ? 'No lo conviertas en prioridad: sirve para situar el tema o resolver dudas concretas.'
        : 'No amplíes por libre antes de dominar lo marcado en este mundo.';
  const trainText = unit.topicIds.length > 1
    ? 'Después haz los temas en orden y cierra con el cuestionario final del mundo.'
    : 'Después haz el test del tema y repite solo si no llegas al mínimo.';
  return { study, sourceText, avoidText, trainText };
}

function renderUnitStudyBrief(unit, reading) {
  const guide = unitStudyPlainGuide(unit, reading);
  if (priorityTopics(state.content.historyReading, unit.id).length) {
    guide.study = unit.id === 'U09' ? 'Definición de patrimonio inmaterial, manifestaciones, salvaguardia, transmisión, competencias e instrumentos.' : 'Propiedad intelectual: autoría, obras, derechos, duración, límites, cesiones, intérpretes, productores y gestión.';
    guide.avoidText = 'Prioridad especial de estudio: la ponderación estimada no debe llevarte a omitir este refuerzo.';
    guide.trainText = 'Lee la ficha ampliada y la ley, repite el test prioritario y aplica lo aprendido al supuesto Patrimonio y derechos. El acceso excepcional no marca otros temas como aprobados.';
  }
  return `
    <aside class="unit-study-brief" aria-label="Qué estudiar en este mundo">
      <div><strong>Estudia</strong><span>${escapeHtml(guide.study)}</span></div>
      <div><strong>Material</strong><span>${escapeHtml(guide.sourceText)}</span></div>
      <div><strong>No te líes</strong><span>${escapeHtml(guide.avoidText)}</span></div>
      <div><strong>Entrena así</strong><span>${escapeHtml(guide.trainText)}</span></div>
    </aside>`;
}

function studyScopeBadge(scope) {
  const status = studyStatus(scope.status);
  return `<span class="scope-badge is-${escapeHtml(status.tone || scope.status)}">${escapeHtml(status.label)}</span>`;
}

function lawNeedsDefaultStudyCut(lawId) {
  const scope = lawStudyScope(lawId);
  return ['partial', 'support', 'context', 'low', 'excluded'].includes(scope.status);
}

function renderHomeMenu() {
  $('#home-menu').innerHTML = `
    <button class="home-menu-card menu-guide" type="button" data-home-action="guide"><span class="home-menu-icon" aria-hidden="true">✦</span><span class="home-menu-label">Gu&#237;a</span><small>La ruta de estudio para preparar esta oposici&#243;n.</small></button>
    <button class="home-menu-card menu-story" type="button" data-home-action="story"><span class="home-menu-icon" aria-hidden="true">◈</span><span class="home-menu-label">Modo historia</span><small>Lee a tu ritmo y practica por unidades.</small></button>
    <button class="home-menu-card menu-free is-primary" id="start-free" type="button"><span class="home-menu-icon" aria-hidden="true">☷</span><span class="home-menu-label">Pr&#225;ctica libre</span><small>Preguntas del banco completo, sin orden obligatorio.</small></button>
    <button class="home-menu-card menu-exam" id="start-exam" type="button"><span class="home-menu-icon" aria-hidden="true">?</span><span class="home-menu-label">Modo examen</span><small>Simulacro proporcional con la configuraci&#243;n elegida.</small></button>
    <button class="home-menu-card menu-review" type="button" data-home-action="review"><span class="home-menu-icon" aria-hidden="true">↻</span><span class="home-menu-label">Repaso</span><small>Fallos, blancos y preguntas marcadas como dudosas.</small></button>
    <button class="home-menu-card menu-practical" type="button" data-home-action="practico"><span class="home-menu-icon" aria-hidden="true">◆</span><span class="home-menu-label">Supuesto pr&#225;ctico</span><small>Qu&#233; es, hist&#243;rico y supuestos para entrenar.</small></button>
    <button class="home-menu-card menu-laws" type="button" data-home-action="laws"><span class="home-menu-icon" aria-hidden="true">§</span><span class="home-menu-label">Estudio</span><small>Legislación y fuentes de apoyo, separadas por tipo.</small></button>
    <button class="home-menu-card menu-official" type="button" data-home-action="official"><span class="home-menu-icon" aria-hidden="true">▣</span><span class="home-menu-label">Material oficial</span><small>Ex&#225;menes anteriores y documentos de referencia.</small></button>`;
}

function nextHomeGuidance() {
  if (state.progress.activeSession?.questionIds?.length) {
    return {
      tone: 'resume',
      kicker: 'Sesión guardada',
      title: 'Ahora toca: continuar donde lo dejaste',
      body: 'Hay un test empezado. Lo más fácil es retomarlo antes de abrir otro bloque.',
      action: 'Continuar sesión',
      actionType: 'resume'
    };
  }

  const dueReview = reviewCandidates();
  if (dueReview.length >= 5) {
    return {
      tone: 'review',
      kicker: 'Repaso pendiente',
      title: `Ahora toca: consolidar ${Math.min(10, dueReview.length)} preguntas`,
      body: 'Son fallos, blancos o dudas que ya toca volver a mirar. Después continúa por el punto marcado en Historia.',
      action: 'Hacer repaso breve',
      actionType: 'review'
    };
  }

  const units = orderedUnits();
  const unitIndex = units.findIndex((unit, index) => unitIsUnlocked(index) && !unitCleared(state.progress, unit.id));
  if (unitIndex === -1) {
    return {
      tone: 'complete',
      kicker: Object.keys(state.progress.deferredTests || {}).length ? 'Recorrido abierto · hay tests pendientes' : 'Historia completa',
      title: 'Ahora toca: consolidar y simular',
      body: 'Ya está abierto el camino completo. Lo útil ahora es repasar fallos y alternar con modo examen.',
      action: 'Ir a repaso',
      actionType: 'review'
    };
  }

  const unit = units[unitIndex];
  const unitWeight = formatExamWeight(unitExamWeight(unit));
  if (!unitReadingGatePassed(unit)) {
    const reading = unitReadingProgress(unit);
    const pending = Math.max(0, reading.total - reading.read);
    return {
      tone: 'reading',
      kicker: `Mundo ${unitIndex + 1} de ${units.length} · ${unitWeight} del examen`,
      title: `Ahora toca: leer ${unit.title}`,
      body: `Te quedan ${pending} lectura(s) de este mundo. Márcalas una a una y después se desbloquean sus tests.`,
      action: 'Abrir modo Historia',
      actionType: 'story',
      unitId: unit.id
    };
  }

  const topicId = unit.topicIds.find((id, topicIndex) => !topicCleared(state.progress, id) && topicIsUnlocked(unit, unitIndex, topicIndex));
  if (topicId) {
    const topic = state.content.topicsById[topicId];
    return {
      tone: 'quiz',
      kicker: `Mundo ${unitIndex + 1} de ${units.length} · ${unitWeight} del examen`,
      title: `Ahora toca: ${topicLabel(topic)}`,
      body: `Haz el cuestionario breve de este tema. Si no sale, reintentas: no es castigo, es entrenamiento.`,
      action: 'Empezar test',
      actionType: 'topic',
      unitId: unit.id,
      topicId
    };
  }

  return {
    tone: 'final',
    kicker: `Mundo ${unitIndex + 1} de ${units.length} · ${unitWeight} del examen`,
    title: `Ahora toca: cerrar ${unit.title}`,
    body: 'Ya has pasado los temas de este mundo. Te queda el cuestionario final para registrarlo como superado.',
    action: 'Hacer final',
    actionType: 'unit-final',
    unitId: unit.id
  };
}

function renderHomeGuidance() {
  const panel = $('#home-guidance');
  if (!panel || !state.content.studyPlan) return;
  const guidance = nextHomeGuidance();
  panel.className = `home-guidance is-${guidance.tone}`;
  panel.innerHTML = `
    <div class="home-guidance-copy">
      <span>${escapeHtml(guidance.kicker)}</span>
      <strong>${escapeHtml(guidance.title)}</strong>
      <p>${escapeHtml(guidance.body)}</p>
    </div>
    <button
      id="home-guidance-action"
      class="primary compact-action"
      type="button"
      data-guidance-action="${escapeHtml(guidance.actionType)}"
      data-guidance-unit="${escapeHtml(guidance.unitId || '')}"
      data-guidance-topic="${escapeHtml(guidance.topicId || '')}"
    >${escapeHtml(guidance.action)}</button>`;
}

function handleHomeGuidanceAction() {
  const button = $('#home-guidance-action');
  if (!button) return;
  const action = button.dataset.guidanceAction;
  if (action === 'resume') resumeActiveSession();
  else if (action === 'review') start('repaso');
  else if (action === 'topic') start('historia-tema', button.dataset.guidanceTopic, 'aleatorio', button.dataset.guidanceUnit);
  else if (action === 'unit-final') start('historia-unidad', button.dataset.guidanceUnit, 'aleatorio', button.dataset.guidanceUnit);
  else openStoryAtUnit(button.dataset.guidanceUnit);
}

function renderExamChoicePanel() {
  const menu = $('#home-menu');
  const oldPanel = $('#exam-choice-panel');
  if (oldPanel) oldPanel.remove();
  menu.insertAdjacentHTML('afterend', `
    <section id="exam-choice-panel" class="exam-choice-panel home-panel" hidden>
      <div class="panel-back-row"><button class="secondary" type="button" data-exam-back>&#8592; Inicio</button></div>
      <span class="guide-kicker">Modo examen</span>
      <h2>Elige el tipo de examen</h2>
      <p>Selecciona una opción. La primera está preseleccionada porque es la que reproduce la convocatoria actual.</p>
      <div class="exam-choice-grid" role="radiogroup" aria-label="Tipo de examen">
        <button class="exam-choice-card is-selected" type="button" data-exam-choice="aleatorio" role="radio" aria-checked="true">
          <span class="exam-choice-icon" aria-hidden="true">◉</span><strong>Examen aleatorio</strong><small>100 preguntas proporcionales del banco vigente.</small><b>Recomendado</b>
        </button>
        <button class="exam-choice-card" type="button" data-exam-choice="historico" role="radio" aria-checked="false">
          <span class="exam-choice-icon" aria-hidden="true">▣</span><strong>Examen histórico</strong><small>Cuestionarios oficiales anteriores para comparar el nivel.</small>
        </button>
      </div>
      <button id="start-selected-exam" class="primary exam-start" type="button">Comenzar examen aleatorio</button>
    </section>`);
  let selected = 'aleatorio';
  const panel = $('#exam-choice-panel');
  panel.querySelector('[data-exam-back]').addEventListener('click', returnHome);
  panel.querySelectorAll('[data-exam-choice]').forEach(card => card.addEventListener('click', () => {
    selected = card.dataset.examChoice;
    panel.querySelectorAll('[data-exam-choice]').forEach(item => {
      const active = item === card;
      item.classList.toggle('is-selected', active);
      item.setAttribute('aria-checked', String(active));
    });
    $('#start-selected-exam').textContent = `Comenzar examen ${selected === 'historico' ? 'histórico' : 'aleatorio'}`;
  }));
  $('#start-selected-exam').addEventListener('click', () => start('examen', null, selected));
}

function renderOfficialStudyLink() {
  const list = $('#home-official ul');
  if (!list || list.querySelector('[data-m1-study-link]')) return;
  list.insertAdjacentHTML('beforeend', '<li><a data-m1-study-link href="docs/CUESTIONARIOS_M1_CULTURA.md">Gu&#237;a de cuestionarios t&#233;cnicos M1 Cultura</a></li>');
}

function openExamChoicePanel() {
  document.querySelectorAll('.home-panel').forEach(panel => { panel.hidden = panel.id !== 'exam-choice-panel'; });
  $('#exam-choice-panel').hidden = false;
  $('#exam-choice-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderFreePracticePanel() {
  const menu = $('#home-menu');
  const oldPanel = $('#free-choice-panel');
  if (oldPanel) oldPanel.remove();
  menu.insertAdjacentHTML('afterend', `
    <section id="free-choice-panel" class="free-choice-panel home-panel" hidden>
      <div class="panel-back-row"><button class="secondary" type="button" data-free-back>&#8592; Inicio</button></div>
      <span class="guide-kicker">Práctica libre</span>
      <h2>Elige qué quieres practicar</h2>
      <p>Acota por mundo, tema o tipo de fuente. Si dejas todo en “Todo”, la práctica usa el banco completo.</p>
      <form id="free-filter-form" class="free-filter-form">
        <label>Bloque o mundo
          <select id="free-unit-filter" name="unitId"></select>
        </label>
        <label>Tema concreto
          <select id="free-topic-filter" name="topicId"></select>
        </label>
        <label>Tipo de fuente
          <select id="free-source-filter" name="sourceType">
            <option value="all">Todas las fuentes</option>
            <option value="law">Legislación</option>
            <option value="reference">Fuentes / bibliografía</option>
            <option value="official">Exámenes oficiales incorporados</option>
          </select>
        </label>
        <p id="free-filter-count" class="free-filter-count" aria-live="polite"></p>
        <button id="start-filtered-free" class="primary exam-start" type="submit">Empezar práctica</button>
      </form>
    </section>`);
  $('#free-choice-panel').querySelector('[data-free-back]').addEventListener('click', returnHome);
  $('#free-filter-form').addEventListener('change', refreshFreePracticeCount);
  $('#free-filter-form').addEventListener('submit', event => {
    event.preventDefault();
    start('libre', currentFreePracticeFilters());
  });
}

function renderFreePracticeOptions() {
  const unitSelect = $('#free-unit-filter');
  const topicSelect = $('#free-topic-filter');
  if (!unitSelect || !topicSelect || !state.content) return;
  unitSelect.innerHTML = '<option value="">Todos los mundos</option>'
    + orderedUnits().map(unit => `<option value="${escapeHtml(unit.id)}">${escapeHtml(unit.order)}. ${escapeHtml(unit.title)} · ${escapeHtml(formatExamWeight(unit.weight))}</option>`).join('');
  topicSelect.innerHTML = '<option value="">Todos los temas</option>'
    + state.content.syllabus.topics.map(topic => `<option value="${escapeHtml(topic.id)}">${escapeHtml(topicLabel(topic))} · ${escapeHtml(topic.title)}</option>`).join('');
  refreshFreePracticeCount();
}

function currentFreePracticeFilters() {
  return {
    unitId: $('#free-unit-filter')?.value || '',
    topicId: $('#free-topic-filter')?.value || '',
    sourceType: $('#free-source-filter')?.value || 'all',
    part: 'all'
  };
}

function refreshFreePracticeCount() {
  if (!state.content || !$('#free-filter-count')) return;
  const count = countFreePracticeQuestions(state.content, currentFreePracticeFilters());
  $('#start-filtered-free').disabled = count <= 0;
  $('#free-filter-count').textContent = count > 0
    ? `${count} preguntas activas con esta selección.`
    : 'No hay preguntas activas con esta combinación de filtros.';
}

function openFreePracticePanel() {
  renderFreePracticeOptions();
  document.querySelectorAll('.home-panel').forEach(panel => { panel.hidden = panel.id !== 'free-choice-panel'; });
  $('#free-choice-panel').hidden = false;
  $('#free-choice-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderPracticalPanel() {
  clearInterval(practicalTimer);
  practicalTimer = null;
  $('#home-practical').innerHTML = `
    <div class="panel-back-row"><button class="secondary" type="button" data-practical-back>&#8592; Inicio</button></div>
    <h2>Supuesto pr&#225;ctico</h2>
    <p>Empieza por uno de estos caminos. Cada tarjeta abre el apartado correspondiente del dossier, con índice y navegación.</p>
    <aside class="practical-roadmap">
      <strong>Orden recomendado</strong>
      <ol>
        <li>Leer <em>Qu&#233; es</em> para entender formato y puntuaci&#243;n.</li>
        <li>Mirar <em>Hist&#243;rico real</em> para ver qu&#233; ha pedido de verdad el tribunal.</li>
        <li>Practicar con <em>Supuesto futuro</em> y despu&#233;s escribir una respuesta semanal a reloj.</li>
      </ol>
    </aside>
    <div class="practical-menu" aria-label="Apartados del supuesto pr&#225;ctico">
      <button class="practical-menu-card practical-menu-0" type="button" data-practical-anchor="study-1-la-prueba"><span class="practical-menu-icon">0</span><strong>Qu&#233; es</strong><small>Formato, tiempo, puntuaci&#243;n y lectura oral.</small></button>
      <button class="practical-menu-card practical-menu-1" type="button" data-practical-anchor="study-2-lo-que-de-verdad-pide-el-tribunal"><span class="practical-menu-icon">1</span><strong>Hist&#243;rico real</strong><small>Qu&#233; han pedido los supuestos reales.</small></button>
      <button class="practical-menu-card practical-menu-2" type="button" data-practical-anchor="study-4-supuesto-futuro-de-entrenamiento"><span class="practical-menu-icon">2</span><strong>Supuesto futuro</strong><small>Modelo bueno de entrenamiento, no predicci&#243;n cerrada.</small></button>
    </div>
    <h3 class="practical-subtitle">Supuestos para entrenar</h3>
    <div class="practical-subcases" aria-label="Supuestos pr&#225;cticos de entrenamiento">
      <button class="practical-subcase-card" type="button" data-practical-anchor="study-5-las-estructuras-que-hay-que-llevar-memorizadas"><span class="practical-subcase-icon">1</span><strong>Estructuras</strong><small>Pliego, proyecto, nota de prensa y plan.</small></button>
      <button class="practical-subcase-card" type="button" data-practical-anchor="study-6-el-guion-de-emergencia-familia-b"><span class="practical-subcase-icon">2</span><strong>Emergencia</strong><small>Incidente en funci&#243;n y evacuaci&#243;n.</small></button>
      <button class="practical-subcase-card" type="button" data-practical-doc="practico-zarzuela-2022"><span class="practical-subcase-icon">3</span><strong>Zarzuela 2022</strong><small>El caso real de La Gatita con planos.</small></button>
      <button class="practical-subcase-card" type="button" data-practical-trainer><span class="practical-subcase-icon">4</span><strong>Entrenamiento</strong><small>Escribe a reloj, guarda el borrador y revísalo con una lista de control.</small></button>
      <button class="practical-subcase-card" type="button" data-practical-anchor="study-9-supuestos-originales-incorporados"><span class="practical-subcase-icon">5</span><strong>PDF reales</strong><small>Siete supuestos originales para leer en contexto.</small></button>
      <button class="practical-subcase-card" type="button" data-practical-doc="practico-patrimonio-derechos"><span class="practical-subcase-icon">N</span><strong>Nuevo · Patrimonio y derechos</strong><small>Supuesto completo, ocho tareas, resolución y variantes.</small></button>
    </div>
    <h3 class="practical-subtitle">Material visual</h3>
    <p>Planos y esquemas para reconocer el espacio esc&#233;nico y leer un supuesto.</p>
    <div class="practical-grid">
      <figure><img src="assets/practico/esquema_teatro_italiana.svg" alt="Esquema de un teatro a la italiana con vocabulario t&#233;cnico" loading="lazy"><figcaption>Esquema did&#225;ctico &#183; teatro a la italiana</figcaption></figure>
      <figure><img src="assets/practico/esquema_configuracion_invertida.svg" alt="Esquema de configuraci&#243;n invertida con evacuaci&#243;n y tel&#243;n cortafuegos" loading="lazy"><figcaption>Esquema did&#225;ctico &#183; configuraci&#243;n invertida</figcaption></figure>
      <figure><img src="assets/practico/plano_zarzuela_normal_2022.png" alt="Plano del Teatro de la Zarzuela en configuraci&#243;n normal" loading="lazy"><figcaption>Plano real &#183; configuraci&#243;n normal</figcaption></figure>
      <figure><img src="assets/practico/plano_zarzuela_la_gatita_2022.png" alt="Plano del Teatro de la Zarzuela durante La Gatita" loading="lazy"><figcaption>Plano real &#183; configuraci&#243;n de La Gatita</figcaption></figure>
    </div>
    <p class="practical-note">Los planos reales se conservan para uso personal y como ejercicio de lectura del supuesto pr&#225;ctico. Los esquemas did&#225;cticos son material original.</p>`;
  $('#home-practical').querySelector('[data-practical-back]').addEventListener('click', returnHome);
  $('#home-practical').querySelectorAll('[data-practical-anchor], [data-practical-doc]').forEach(button => {
    button.addEventListener('click', () => openStudyDocument(button.dataset.practicalDoc || 'practico', button.dataset.practicalAnchor));
  });
  $('#home-practical').querySelector('[data-practical-trainer]')?.addEventListener('click', renderPracticalTrainer);
}

function practicalTimeLabel(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function renderPracticalTrainer() {
  clearInterval(practicalTimer);
  practicalTimer = null;
  const draft = state.progress.practicalDraft || '';
  const checked = state.progress.practicalChecklist || [];
  const promptIndex = Number(state.progress.practicalPromptIndex) || 0;
  const checks = [
    'He respondido todas las tareas del enunciado.',
    'He utilizado datos concretos del caso.',
    'La respuesta tiene títulos, orden y una conclusión clara.',
    'He incluido seguridad, accesibilidad, género o dimensión pública solo cuando encajan.',
    'He reservado tiempo para revisar y corregir.'
  ];
  $('#home-practical').innerHTML = `
    <div class="panel-back-row"><button class="secondary" type="button" data-practical-menu>&#8592; Supuesto pr&#225;ctico</button></div>
    <span class="guide-kicker">Entrenamiento escrito</span>
    <h2>Simula las dos horas</h2>
    <p>Elige un encargo, escribe una respuesta completa y compru&#233;bala al terminar. El borrador se guarda en este dispositivo.</p>
    <p><button class="secondary compact-action" type="button" data-open-priority-practical>Leer supuesto completo: Patrimonio y derechos</button></p>
    <section class="practical-trainer">
      <label for="practical-prompt"><strong>Enunciado de entrenamiento</strong></label>
      <select id="practical-prompt">
        <option ${promptIndex === 0 ? 'selected' : ''}>Planifica la presentación de una temporada cultural: objetivos, públicos, calendario, recursos, comunicación e indicadores.</option>
        <option ${promptIndex === 1 ? 'selected' : ''}>Redacta el protocolo de actuación ante una incidencia durante una función, utilizando los recursos y espacios descritos.</option>
        <option ${promptIndex === 2 ? 'selected' : ''}>Prepara un proyecto de mediación y desarrollo de públicos para un centro cultural público.</option>
        <option ${promptIndex === 3 ? 'selected' : ''}>Voces del Río: resuelve las ocho tareas del supuesto Patrimonio y derechos. Dispones de doce semanas, 36.000 euros, doce portadores y ocho aprendices; debes entregar informe, ficha, plan de salvaguardia, matriz de derechos, comunicación, calendario y presupuesto, indicadores e incidencias. Consulta el enunciado completo antes de iniciar el reloj.</option>
      </select>
      <div class="practical-clock" aria-live="polite"><strong id="practical-time">02:00:00</strong><div><button class="primary compact-action" type="button" data-timer-start>Iniciar</button><button class="secondary compact-action" type="button" data-timer-pause>Pausar</button><button class="secondary compact-action" type="button" data-timer-reset>Reiniciar</button></div></div>
      <label for="practical-answer"><strong>Respuesta</strong><span id="practical-word-count">0 palabras</span></label>
      <textarea id="practical-answer" rows="18" placeholder="Empieza por inventariar los datos del enunciado y ordenar las tareas…">${escapeHtml(draft)}</textarea>
      <fieldset class="practical-checklist"><legend>Comprobación final</legend>${checks.map((item, index) => `<label><input type="checkbox" value="${index}" ${checked.includes(index) ? 'checked' : ''}> <span>${escapeHtml(item)}</span></label>`).join('')}</fieldset>
      <div class="practical-trainer-actions"><button class="secondary" type="button" data-open-practical-method>Ver estructura y m&#233;todo</button><button class="secondary danger-action" type="button" data-clear-practical>Vaciar borrador</button></div>
    </section>`;
  let remaining = 7200;
  const time = $('#practical-time');
  const answer = $('#practical-answer');
  const countWords = () => {
    const words = answer.value.trim() ? answer.value.trim().split(/\s+/).length : 0;
    $('#practical-word-count').textContent = `${words} palabra${words === 1 ? '' : 's'}`;
  };
  const stopTimer = () => {
    clearInterval(practicalTimer);
    practicalTimer = null;
  };
  $('#home-practical').querySelector('[data-practical-menu]').addEventListener('click', renderPracticalPanel);
  $('#home-practical').querySelector('[data-open-priority-practical]').addEventListener('click', () => openStudyDocument('practico-patrimonio-derechos'));
  $('#home-practical').querySelector('[data-timer-start]').addEventListener('click', () => {
    if (practicalTimer || remaining <= 0) return;
    practicalTimer = setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      time.textContent = practicalTimeLabel(remaining);
      if (!remaining) stopTimer();
    }, 1000);
  });
  $('#home-practical').querySelector('[data-timer-pause]').addEventListener('click', stopTimer);
  $('#home-practical').querySelector('[data-timer-reset]').addEventListener('click', () => {
    stopTimer();
    remaining = 7200;
    time.textContent = practicalTimeLabel(remaining);
  });
  $('#practical-prompt').addEventListener('change', event => {
    state.progress.practicalPromptIndex = event.currentTarget.selectedIndex;
    state.progress = progressStore.save(state.progress);
  });
  answer.addEventListener('input', () => {
    countWords();
    state.progress.practicalDraft = answer.value;
    state.progress = progressStore.save(state.progress);
  });
  $('#home-practical').querySelector('.practical-checklist').addEventListener('change', event => {
    const values = [...event.currentTarget.querySelectorAll('input:checked')].map(input => Number(input.value));
    state.progress.practicalChecklist = values;
    state.progress = progressStore.save(state.progress);
  });
  $('#home-practical').querySelector('[data-open-practical-method]').addEventListener('click', () => openStudyDocument('practico', 'study-5-las-estructuras-que-hay-que-llevar-memorizadas'));
  $('#home-practical').querySelector('[data-clear-practical]').addEventListener('click', () => {
    answer.value = '';
    countWords();
    state.progress.practicalDraft = '';
    state.progress = progressStore.save(state.progress);
  });
  countWords();
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/!\[([^\]]*)\]\(((?:docs|data|assets)\/[^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+|#[^)]+|(?:docs|data|assets)\/[^)]+)\)/g, (match, label, url) => url.startsWith('http')
      ? `<a href="${url}" target="_blank" rel="noreferrer">${label}</a>`
      : `<a href="${url}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r/g, '').split('\n');
  const output = [];
  const toc = [];
  const usedHeadingIds = new Set();
  let paragraph = [];
  let list = null;
  let tableRows = null;
  const flushParagraph = () => {
    if (paragraph.length) {
      output.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (!list) return;
    output.push(`</${list}>`);
    list = null;
  };
  const flushTable = () => {
    if (!tableRows?.length) { tableRows = null; return; }
    const [header, ...rows] = tableRows;
    output.push(`<div class="study-table-wrap"><table><thead><tr>${header.map(cell => `<th>${inlineMarkdown(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${header.map((_, index) => `<td>${inlineMarkdown(row[index] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    tableRows = null;
  };
  for (const line of lines) {
    if (!line.trim()) { flushParagraph(); closeList(); flushTable(); continue; }
    const tableLine = line.match(/^\s*\|(.+)\|\s*$/);
    if (tableLine) {
      flushParagraph(); closeList();
      const cells = tableLine[1].split('|').map(cell => cell.trim());
      if (cells.every(cell => /^:?-{3,}:?$/.test(cell))) continue;
      (tableRows ||= []).push(cells);
      continue;
    }
    flushTable();
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph(); closeList();
      const text = heading[2].replace(/[*_`]/g, '').trim();
      const baseId = `study-${text.toLocaleLowerCase('es-ES').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
      let id = baseId;
      let suffix = 2;
      while (usedHeadingIds.has(id)) id = `${baseId}-${suffix++}`;
      usedHeadingIds.add(id);
      toc.push({ id, level: heading[1].length, text });
      output.push(`<h${heading[1].length} id="${id}">${inlineMarkdown(heading[2])}</h${heading[1].length}>`);
      continue;
    }
    const quote = line.match(/^>\s?(.+)$/);
    if (quote) { flushParagraph(); closeList(); output.push(`<blockquote>${inlineMarkdown(quote[1])}</blockquote>`); continue; }
    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const kind = unordered ? 'ul' : 'ol';
      if (list !== kind) { closeList(); output.push(`<${kind}>`); list = kind; }
      output.push(`<li>${inlineMarkdown((unordered || ordered)[1])}</li>`);
      continue;
    }
    closeList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  closeList();
  flushTable();
  return { html: output.join(''), toc };
}

function sourceHtmlToStudyHtml(sourceHtml) {
  const parsed = new DOMParser().parseFromString(sourceHtml, 'text/html');
  const main = parsed.querySelector('main') || parsed.body;
  main.querySelectorAll('script, style').forEach(node => node.remove());
  const usedHeadingIds = new Set();
  const toc = [];
  main.querySelectorAll('h1,h2,h3,h4').forEach(heading => {
    const text = heading.textContent.replace(/\s+/g, ' ').trim();
    if (!text) return;
    const level = Number(heading.tagName.slice(1));
    const baseId = heading.id || `study-${text.toLocaleLowerCase('es-ES').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    let id = baseId;
    let suffix = 2;
    while (usedHeadingIds.has(id)) id = `${baseId}-${suffix++}`;
    usedHeadingIds.add(id);
    heading.id = id;
    toc.push({ id, level, text });
  });
  main.querySelectorAll('a[href^="http"]').forEach(link => {
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noreferrer');
  });
  return { html: main.innerHTML, toc };
}

function renderStudyLibrary() {
  $('#study-category-grid').innerHTML = studyCategories.map(category => `
    <button class="study-category-card" type="button" data-study-category="${escapeHtml(category.id)}">
      <span class="study-category-icon" aria-hidden="true">${escapeHtml(category.icon)}</span>
      <strong>${escapeHtml(category.title)}</strong>
      <small>${escapeHtml(category.summary)}</small>
    </button>`).join('');
}

function openStudyCategory(categoryId) {
  const category = studyCategories.find(item => item.id === categoryId) || studyCategories[0];
  activeStudyCategory = category.id;
  $('#study-category-title').textContent = category.title;
  $('#study-category-subtitle').textContent = category.summary;
  const documents = allStudyDocuments().filter(item => studyDocumentCategory(item.id) === category.id && item.showInStudyCatalog !== false);
  $('#study-catalog-list').innerHTML = documents.length
    ? documents.map(document => `
      <article class="study-doc-card">
        <span class="reading-type">${escapeHtml(studyDocumentTypeLabel(document))}</span>
        <h3>${escapeHtml(document.title)}</h3>
        <p>${escapeHtml(document.summary)}</p>
        <button class="secondary study-doc-open" type="button" data-study-doc="${escapeHtml(document.id)}">${escapeHtml(studyDocumentActionLabel(document))}</button>
      </article>`).join('')
    : '<p class="study-empty">Todavía no hay documentos en esta categoría.</p>';
  $('#study-document-view').hidden = true;
  $('#study-catalog-view').hidden = false;
  show('study');
  window.scrollTo(0, 0);
}

function renderDocumentStudyContext(documentId) {
  const document = studyDocumentById(documentId);
  const scope = documentStudyScope(documentId);
  const weight = studyDocumentExamWeight(document);
  const topics = (document?.topicIds || [])
    .map(topicId => state.content.topicsById?.[topicId])
    .filter(Boolean);
  const topicBlock = topics.length
    ? `<div class="study-context-topics"><strong>Temas que cubre</strong><ul>${topics.map(topic => `<li>${escapeHtml(topicLabel(topic))}</li>`).join('')}</ul></div>`
    : '';
  const opening = document?.kind === 'study-guide'
    ? '<div><strong>Ficha completa</strong><p>Esta es la lectura breve preparada para estudiar antes del test. La tarjeta anterior era solo la vista previa.</p></div>'
    : '';
  return `<div class="law-context study-scope-context">
    ${opening}
    <div><strong>Alcance de estudio</strong><p>${studyScopeBadge(scope)} ${escapeHtml(scope.study)}</p></div>
    <div><strong>Peso orientativo</strong><p>${weight > 0 ? `Esta fuente sostiene preguntas de temas que suman aproximadamente ${formatExamWeight(weight)} del examen.` : 'Fuente de orientación o contexto: no se estudia por porcentaje propio.'}</p></div>
    ${topicBlock}
  </div>`;
}

async function openStudyDocument(documentId, focusId = null) {
  const studyDocument = studyDocumentById(documentId);
  if (!studyDocument) return;
  activeStudyCategory = studyDocumentCategory(studyDocument.id);
  const categoryDocuments = allStudyDocuments().filter(item => studyDocumentCategory(item.id) === activeStudyCategory && item.showInStudyCatalog !== false);
  const index = categoryDocuments.findIndex(item => item.id === documentId);
  $('#study-page-title').textContent = studyDocument.title;
  $('#study-page-subtitle').textContent = studyDocument.summary;
  $('#study-page-content').innerHTML = '<p>Cargando documento…</p>';
  $('#study-toc-list').innerHTML = '';
  $('#study-prev').disabled = index <= 0;
  $('#study-prev-bottom').disabled = index <= 0;
  $('#study-next').disabled = index >= categoryDocuments.length - 1;
  $('#study-next-bottom').disabled = index >= categoryDocuments.length - 1;
  $('#study-prev').dataset.studyNavigate = categoryDocuments[index - 1]?.id || '';
  $('#study-prev-bottom').dataset.studyNavigate = categoryDocuments[index - 1]?.id || '';
  $('#study-next').dataset.studyNavigate = categoryDocuments[index + 1]?.id || '';
  $('#study-next-bottom').dataset.studyNavigate = categoryDocuments[index + 1]?.id || '';
  $('#study-catalog-view').hidden = true;
  $('#study-document-view').hidden = false;
  show('study');
  try {
    const response = await fetch(studyDocument.file);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawDocument = await response.text();
    const rendered = studyDocument.format === 'html' ? sourceHtmlToStudyHtml(rawDocument) : markdownToHtml(rawDocument);
    $('#study-page-content').innerHTML = `${renderDocumentStudyContext(studyDocument.id)}${rendered.html}`;
    $('#study-toc-list').innerHTML = rendered.toc
      .filter(item => item.level <= 4)
      .map(item => `<a class="study-toc-link level-${item.level}" href="#${item.id}">${escapeHtml(item.text)}</a>`)
      .join('');
    if (studyTocCleanup) studyTocCleanup();
    const tocItems = rendered.toc.filter(item => item.level <= 4);
    const updateToc = () => {
      const current = tocItems
        .map(item => ({ item, node: document.getElementById(item.id) }))
        .filter(entry => entry.node && entry.node.getBoundingClientRect().top <= 150)
        .pop()?.item;
        $('#study-toc-list').querySelectorAll('.study-toc-link').forEach(link => {
          link.classList.toggle('is-active', link.getAttribute('href') === `#${current?.id || ''}`);
          if (link.getAttribute('href') === `#${current?.id || ''}`) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
    };
    window.addEventListener('scroll', updateToc, { passive: true });
    studyTocCleanup = () => window.removeEventListener('scroll', updateToc);
    $('#study-page-content').scrollTop = 0;
    window.scrollTo(0, 0);
    if (focusId) window.requestAnimationFrame(() => document.getElementById(focusId)?.scrollIntoView({ block: 'start' }));
    updateToc();
  } catch (error) {
    $('#study-page-content').innerHTML = `<p>No se pudo cargar este documento: ${escapeHtml(error.message)}</p>`;
  }
}

function renderLawCatalog() {
  const laws = Object.values(state.content.lawsById || {})
    .filter(law => law.lawId !== 'norma-demo')
    .sort((a, b) => lawCatalogMeta(a).order - lawCatalogMeta(b).order || String(a.title).localeCompare(String(b.title), 'es'));
  const sourceDocuments = allStudyDocuments()
    .filter(document => document.showInStudyCatalog === true && studyDocumentCategory(document.id) === 'fuentes');
  let currentGroup = '';
  const sourceCards = `
    <h3 class="law-catalog-group source-catalog-group">Fuentes y bibliografía</h3>
    ${sourceDocuments.map(document => {
      const weight = studyDocumentExamWeight(document);
      const weightText = weight > 0
        ? `Aporta a temas que suman aprox. ${formatExamWeight(weight)} del examen.`
        : 'Fuente de orientación o consulta, sin peso directo propio.';
      return `
      <button class="law-catalog-card source-catalog-card" type="button" data-study-doc="${escapeHtml(document.id)}">
        <span class="law-catalog-icon" aria-hidden="true">✦</span>
        <span class="reading-type">${escapeHtml(studyDocumentTypeLabel(document))}</span>
        <strong>${escapeHtml(document.title)}</strong>
        ${studyScopeBadge(documentStudyScope(document.id))}
        <small>${escapeHtml(document.summary)}</small>
        <span class="exam-weight-chip">${escapeHtml(weightText)}</span>
        <span class="source-card-action">${escapeHtml(studyDocumentActionLabel(document))} →</span>
      </button>`;
    }).join('')}`;
  const lawCards = laws.map(law => {
    const meta = lawCatalogMeta(law);
    const heading = meta.group !== currentGroup ? `<h3 class="law-catalog-group law-group-${escapeHtml(meta.key)}">Legislación · ${escapeHtml(meta.group)}</h3>` : '';
    currentGroup = meta.group;
    return `${heading}
      <button class="law-catalog-card law-group-${escapeHtml(meta.key)}" type="button" data-law-id="${escapeHtml(law.lawId)}">
        <span class="law-catalog-icon" aria-hidden="true">${escapeHtml(meta.icon)}</span>
        <strong>${escapeHtml(law.title)}</strong>
        ${studyScopeBadge(lawStudyScope(law.lawId))}
        ${renderLawContext(law, true)}
      </button>`;
  }).join('');
  $('#law-catalog-grid').innerHTML = `${sourceCards}${lawCards}`;
}

const lawSimpleNotes = {
  'ce-1978': 'Fija los valores, derechos y principios de organización que encuadran toda la actividad pública.',
  'rdleg-5-2015': 'Es la norma básica del empleo público: clases de personal, derechos, deberes y régimen disciplinario.',
  'convenio-iv': 'Concreta las condiciones de trabajo del personal laboral de la Administración General del Estado.',
  'ley-39-2015': 'Es la norma central del procedimiento administrativo común, los plazos, los actos y la relación electrónica.',
  'ley-40-2015': 'Ordena el régimen jurídico del sector público, sus órganos, competencias y relaciones interadministrativas.',
  'ley-9-2017-lcsp': 'Regula cómo contratan las entidades públicas y los principios de publicidad, igualdad y transparencia.',
  'ley-31-1995': 'Establece el marco general de prevención de riesgos laborales y las obligaciones de protección.',
  'rd-171-2004': 'Es imprescindible cuando coinciden teatro, compañía, montaje y empresas externas: regula su coordinación preventiva.',
  'rd-393-2007': 'Define la Norma Básica de Autoprotección y la respuesta organizada ante emergencias en centros y espectáculos.',
  'rd-2816-1982': 'Aporta reglas de seguridad y funcionamiento de los espectáculos y locales de pública concurrencia.',
  'ley-16-1985': 'Es el marco general del patrimonio histórico español, su protección y su transmisión.',
  'ley-50-1984': 'Define la creación y el marco institucional del INAEM, organismo central de esta oposición.',
  'rd-1245-2002': 'Describe la organización y el funcionamiento del INAEM y ayuda a estudiar sus órganos y centros.',
  'rd-1435-1985': 'Regula la relación laboral especial de artistas en espectáculos públicos, relevante para contratación y producción.',
  'lo-3-2007': 'Introduce la igualdad efectiva entre mujeres y hombres y sus obligaciones para las administraciones y entidades.',
  'ley-49-2002': 'Regula el mecenazgo y los incentivos fiscales que pueden sostener proyectos y actividades culturales.'
};

const lawCatalogGroups = [
  { key: 'constitutional', group: 'Constitución y organización del Estado', icon: '◆', ids: ['ce-1978', 'ley-50-1997', 'rdleg-5-2015', 'ley-40-2015', 'ley-39-2015', 'ley-9-2017-lcsp'], start: 10 },
  { key: 'laboral', group: 'Empleo público, trabajo y prevención', icon: '▣', ids: ['convenio-iv', 'rdleg-2-2015-et', 'ley-53-1984', 'ley-31-1995', 'rd-171-2004', 'rd-393-2007'], start: 100 },
  { key: 'inaem', group: 'INAEM y centros culturales', icon: '✦', ids: ['ley-50-1984', 'rd-1245-2002', 'rd-1028-2025', 'rd-2491-1996'], start: 200 },
  { key: 'culture', group: 'Cultura, patrimonio y financiación', icon: '●', ids: ['ley-16-1985', 'rd-1435-1985', 'ley-49-2002', 'ley-50-2002'], start: 300 },
  { key: 'europe', group: 'Unión Europea', icon: '★', ids: ['eu-teu-2012', 'eu-tfeu-2012'], start: 400 },
  { key: 'other', group: 'Otras normas del corpus', icon: '§', ids: [], start: 500 }
];

function lawCatalogMeta(law) {
  const group = lawCatalogGroups.find(item => item.ids.includes(law.lawId)) || lawCatalogGroups[lawCatalogGroups.length - 1];
  const index = group.ids.indexOf(law.lawId);
  return { ...group, order: group.start + (index >= 0 ? index : String(law.title).localeCompare('', 'es')) };
}

function lawImportanceTopics(lawId) {
  const linked = state.content.questions.filter(question => question.source?.lawId === lawId
    && (question.active === true || (question.active !== false && question.origin?.historical !== true)));
  const topics = [...new Set(linked.map(question => question.topicId))]
    .map(topicId => state.content.topicsById[topicId])
    .filter(Boolean)
    .sort((a, b) => a.number - b.number);
  return { count: linked.length, topics };
}

function renderLawContext(law, compact = false) {
  const simpleSummary = state.content.simpleExplanations?.[law.lawId] || lawSimpleNotes[law.lawId] || `Explica las reglas principales de ${law.title}.`;
  const scope = lawStudyScope(law.lawId);
  if (lawExcludedFromTest(state.content.studyScope, law.lawId)) {
    if (compact) return `<span class="law-context law-context-compact"><span class="law-context-text">${escapeHtml(scope.study)}</span></span>`;
    const applicable = state.content.studyScope.laws[law.lawId].applicableLawId;
    return `<aside class="law-context is-excluded" role="note"><div><strong>NO ENTRA en el primer ejercicio</strong><p>${escapeHtml(scope.study)}</p><p>No necesitas marcar esta norma como leída ni memorizar sus reglas. Se conserva para consulta sin romper enlaces anteriores.</p>${applicable ? `<a href="#" data-law-id="${escapeHtml(applicable)}">Abrir el régimen que sí debes estudiar →</a>` : ''}</div></aside>`;
  }
  const weight = lawExamWeight(law.lawId);
  const weightText = weight > 0
    ? `Aporta a temas que suman aprox. ${formatExamWeight(weight)} del examen.`
    : 'Sin peso directo en preguntas activas; úsala como contexto o apoyo.';
  const lawScope = state.content.lawScopes?.laws?.[law.lawId] || state.content.lawScopes?.default;
  const hasSelectedScope = lawScope?.mode === 'selected' && Array.isArray(lawScope.anchorIds) && lawScope.anchorIds.length > 0;
  const hasDefaultStudyCut = Boolean(law.studyFile) || hasSelectedScope || lawNeedsDefaultStudyCut(law.lawId);
  const scopeNote = hasSelectedScope
    ? (lawShowFullText ? 'Ahora estás viendo la norma completa para consulta.' : (lawScope.note || 'Por defecto se muestra solo el alcance marcado para estudiar.'))
    : lawNeedsDefaultStudyCut(law.lawId)
      ? (lawShowFullText ? 'Ahora estás viendo la norma completa para consulta.' : 'Por defecto no se muestra el texto completo, porque esta fuente solo debe usarse con el alcance indicado.')
    : (lawScope?.note || 'La app conserva el texto completo hasta que el alcance parcial esté verificado.');
  if (compact) return `<span class="law-context law-context-compact"><span class="law-context-text">${escapeHtml(simpleSummary)}</span><span class="exam-weight-chip">${escapeHtml(weightText)}</span></span>`;
  const editorial = state.content.studyEditorial?.laws?.[law.lawId];
  const profile = editorial && state.content.studyEditorial?.profiles?.[editorial.profile];
  const focus = editorial?.focus?.map(item => `<li>${escapeHtml(item)}</li>`).join('') || '';
  const introduction = editorial ? `<section class="law-editorial-intro" aria-labelledby="law-editorial-intro-${escapeHtml(law.lawId)}">
    <span class="law-editorial-eyebrow">Antes de leer</span>
    <h2 id="law-editorial-intro-${escapeHtml(law.lawId)}">La idea que organiza esta lectura</h2>
    <p class="law-editorial-lead">${escapeHtml(editorial.bridge)}</p>
    ${profile ? `<p class="law-editorial-lens"><strong>Cómo mirarla:</strong> ${escapeHtml(profile)}</p>` : ''}
    ${focus ? `<div class="law-editorial-focus"><strong>Mientras lees, busca esto</strong><ul>${focus}</ul></div>` : ''}
    ${editorial.example ? `<div class="law-editorial-example"><strong>Llévalo al mundo cultural</strong><p>${escapeHtml(editorial.example)}</p></div>` : ''}
  </section>` : '';
  return `${introduction}<div class="law-context law-context-reading">
    <div><strong>En una frase</strong><p>${escapeHtml(simpleSummary)}</p></div>
    <div><strong>Qué debes estudiar</strong><p>${studyScopeBadge(scope)} ${escapeHtml(scope.study)} ${escapeHtml(scopeNote)}</p>${hasDefaultStudyCut ? `<button class="secondary compact-action law-scope-toggle" type="button" data-toggle-law-full>${lawShowFullText ? 'Ver solo lo que entra' : 'Ver norma completa'}</button>` : ''}</div>
    <div><strong>Peso orientativo</strong><p>${escapeHtml(weightText)}</p></div>
  </div>`;

}

function renderLawEditorialEnd(law) {
  if (lawExcludedFromTest(state.content.studyScope, law.lawId)) return '';
  const editorial = state.content.studyEditorial?.laws?.[law.lawId];
  if (!editorial) return '';
  const list = items => items.map(item => `<li>${escapeHtml(item)}</li>`).join('');
  const terms = editorial.terms.map(item => `<div><dt>${escapeHtml(item.term)}</dt><dd>${escapeHtml(item.meaning)}</dd></div>`).join('');
  return `<section class="law-editorial-end" aria-labelledby="law-editorial-end-${escapeHtml(law.lawId)}">
    <header>
      <span class="law-editorial-eyebrow">Al terminar</span>
      <h2 id="law-editorial-end-${escapeHtml(law.lawId)}">Qué debes llevarte de esta lectura</h2>
      <p>No intentes retener cada frase a la vez. Comprueba primero que puedes explicar estas ideas con tus propias palabras.</p>
    </header>
    <div class="law-editorial-panels">
      <section class="law-editorial-panel is-summary"><h3>Resumen y claves</h3><ul>${list(editorial.keys)}</ul></section>
      <section class="law-editorial-panel is-terms"><h3>Términos clave</h3><dl>${terms}</dl></section>
      <section class="law-editorial-panel is-traps"><h3>Posibles trampas de test</h3><ul>${list(editorial.traps)}</ul></section>
      <section class="law-editorial-panel is-review"><h3>Repaso final</h3><ol>${list(editorial.review)}</ol><p class="law-editorial-review-note">Si alguna respuesta no sale con claridad, vuelve solo al apartado correspondiente antes de hacer el test.</p></section>
    </div>
  </section>`;
}

function lawDisplayFile(law, showFull = false) {
  if (showFull) return law.fullFile || law.file;
  return law.studyFile || law.file;
}

function applyLawScope(main, law, showFull = false) {
  const scope = state.content.lawScopes?.laws?.[law.lawId] || state.content.lawScopes?.default;
  if (!main || showFull || scope?.mode !== 'selected' || !Array.isArray(scope.anchorIds) || !scope.anchorIds.length) return main;
  const allowed = new Set(scope.anchorIds);
  main.querySelectorAll('section, article').forEach(block => {
    const keep = allowed.has(block.id) || [...block.querySelectorAll('[id]')].some(node => allowed.has(node.id));
    if (!keep) block.hidden = true;
  });
  return main;
}

function renderStudyCutPlaceholder(law) {
  const scope = lawStudyScope(law.lawId);
  const main = document.createElement('main');
  main.innerHTML = `<section class="law-study-cut-placeholder">
    <h2>Lectura delimitada</h2>
    <p>Esta fuente está en la app para consulta, pero no debe estudiarse completa como bloque de memoria.</p>
    <p><strong>Qué se debe estudiar:</strong> ${escapeHtml(scope.study)}</p>
    <p>Si hace falta revisar el texto íntegro, usa el botón <em>Ver norma completa</em>.</p>
  </section>`;
  return main;
}

function lawBodyForStudy(main, law, showFull = false) {
  if (!showFull && law.studyFile) return main;
  const scope = state.content.lawScopes?.laws?.[law.lawId] || state.content.lawScopes?.default;
  const hasSelectedScope = scope?.mode === 'selected' && Array.isArray(scope.anchorIds) && scope.anchorIds.length > 0;
  if (!showFull && !hasSelectedScope && lawNeedsDefaultStudyCut(law.lawId)) return renderStudyCutPlaceholder(law);
  return applyLawScope(main, law, showFull);
}

function openLawCatalog() {
  $('#law-document-view').hidden = true;
  $('#law-catalog-view').hidden = false;
  show('law');
  window.scrollTo(0, 0);
}

function lawNavigationItems() {
  return Object.values(state.content.lawsById || {})
    .filter(law => law.lawId !== 'norma-demo')
    .sort((a, b) => String(a.title).localeCompare(String(b.title), 'es'));
}

function ensureLawNavigation() {
  const nav = $('#law-document-view .study-reader-toolbar .study-reader-nav');
  if (!nav || $('#law-prev')) return;
  nav.insertAdjacentHTML('beforeend', '<button id="law-prev" class="secondary" type="button" aria-label="Norma anterior" title="Norma anterior">&larr;</button><button id="law-next" class="secondary" type="button" aria-label="Norma siguiente" title="Norma siguiente">&rarr;</button>');
  $('#law-prev').addEventListener('click', () => openLawDocument($('#law-prev').dataset.lawNavigate, null, lawReturnToStory));
  $('#law-next').addEventListener('click', () => openLawDocument($('#law-next').dataset.lawNavigate, null, lawReturnToStory));
}

function lawHeadingTargets(root) {
  if (!root) return [];
  const selectors = 'h1,h2,h3,h4,p.articulo,p.titulo,p.titulo_num,p.capitulo_num,p.seccion,p.subseccion,p.disposicion,article[data-ref]';
  const seen = new Set();
  return [...root.querySelectorAll(selectors)].filter(node => {
    if (node.matches('article[data-ref]') && node.querySelector('h1,h2,h3,h4,p.articulo,p.titulo,p.titulo_num,p.capitulo_num,p.seccion,p.subseccion,p.disposicion')) return false;
    if (seen.has(node) || !node.textContent.trim() || !node.getClientRects().length) return false;
    seen.add(node);
    return true;
  });
}

function normaliseLawLabels(root) {
  if (!root) return;
  const levels = [
    ['p.titulo, p.titulo_num, p.disposicion', 2],
    ['p.capitulo_num', 3],
    ['p.seccion', 4],
    ['p.articulo', 4]
  ];
  levels.forEach(([selector, level]) => root.querySelectorAll(selector).forEach(node => {
    node.setAttribute('role', 'heading');
    node.setAttribute('aria-level', String(level));
  }));
}

function scrollLawHeading(target, host) {
  if (!target) return;
  if (host && host !== window && typeof host.scrollTo === 'function') {
    const delta = target.getBoundingClientRect().top - host.getBoundingClientRect().top - 12;
    host.scrollTo({ top: Math.max(0, host.scrollTop + delta), behavior: 'smooth' });
  } else {
    target.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
}

function setupLawSectionNavigation(root, host, nav) {
  if (!root || !nav) return;
  const previousCleanup = host === window ? lawSectionCleanup : lawModalSectionCleanup;
  if (previousCleanup) previousCleanup();
  const prev = nav.querySelector('[data-law-section="prev"]');
  const next = nav.querySelector('[data-law-section="next"]');
  const label = nav.querySelector('[data-law-section="label"]');
  const targets = lawHeadingTargets(root);
  nav.classList.add('law-reader-dock');
  if (nav.parentElement !== root) root.appendChild(nav);
  if (!targets.length) { nav.hidden = true; return; }
  nav.hidden = false;
  let current = 0;
  const refresh = () => {
    const marker = host === window ? 96 : host.getBoundingClientRect().top + 20;
    let candidate = 0;
    targets.forEach((target, index) => { if (target.getBoundingClientRect().top <= marker) candidate = index; });
    current = candidate;
    prev.disabled = current <= 0;
    next.disabled = current >= targets.length - 1;
    label.textContent = `${targets.length > 1 ? `${current + 1}/${targets.length} · ` : ''}${targets[current].textContent.replace(/\s+/g, ' ').trim().slice(0, 70)}`;
  };
  const jump = direction => {
    const target = targets[Math.min(targets.length - 1, Math.max(0, current + direction))];
    scrollLawHeading(target, host);
    window.setTimeout(refresh, 260);
  };
  prev.addEventListener('click', () => jump(-1));
  next.addEventListener('click', () => jump(1));
  const scrollTarget = host === window ? window : host;
  scrollTarget.addEventListener('scroll', refresh, { passive: true });
  refresh();
  const cleanup = () => scrollTarget.removeEventListener('scroll', refresh);
  if (host === window) lawSectionCleanup = cleanup;
  else lawModalSectionCleanup = cleanup;
}

async function openLawDocument(lawId, anchorId = null, fromStory = false) {
  const law = state.content.lawsById?.[lawId];
  if (!law) return;
  ensureLawNavigation();
  const laws = lawNavigationItems();
  const lawIndex = laws.findIndex(item => item.lawId === lawId);
  const previousLaw = laws[lawIndex - 1];
  const nextLaw = laws[lawIndex + 1];
  $('#law-prev').disabled = !previousLaw;
  $('#law-next').disabled = !nextLaw;
  $('#law-prev').dataset.lawNavigate = previousLaw?.lawId || '';
  $('#law-next').dataset.lawNavigate = nextLaw?.lawId || '';
  if (activeLawId !== lawId || anchorId) lawShowFullText = false;
  activeLawId = lawId;
  activeLawAnchorId = anchorId;
  lawReturnToStory = fromStory;
  $('#law-back-catalog').textContent = fromStory ? '\u2190 Historia' : '\u2190 Estudio';
  $('#law-page-title').textContent = law.title;
  $('#law-page-subtitle').textContent = `${law.legalReference || ''}${law.versionDate ? ` · versión ${law.versionDate}` : ''}`;
  $('#law-page-content').innerHTML = '<p>Cargando texto jurídico…</p>';
  $('#law-catalog-view').hidden = true;
  $('#law-document-view').hidden = false;
  show('law');
  try {
    const response = await fetch(`data/laws/${lawDisplayFile(law, lawShowFullText)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const source = await response.text();
    const parsed = new DOMParser().parseFromString(source, 'text/html');
    const main = parsed.querySelector('main') || parsed.body;
    main.querySelectorAll('script, style').forEach(node => node.remove());
    normaliseLawLabels(main);
    $('#law-page-content').innerHTML = `${renderLawContext(law)}${lawBodyForStudy(main, law, lawShowFullText).innerHTML}${renderLawEditorialEnd(law)}`;
    $('#law-page-content').querySelector('[data-toggle-law-full]')?.addEventListener('click', () => {
      lawShowFullText = !lawShowFullText;
      openLawDocument(law.lawId, null, lawReturnToStory);
    });
    setupLawSectionNavigation($('#law-page-content'), window, $('#law-section-nav'));
    const target = activeLawAnchorId && document.getElementById(activeLawAnchorId);
    if (target) window.requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    else window.scrollTo(0, 0);
  } catch (error) {
    $('#law-page-content').innerHTML = `<p>No se pudo cargar esta ley: ${escapeHtml(error.message)}</p>`;
  }
}

function closeLawReferenceModal() {
  const modal = $('#law-reference-modal');
  if (!modal) return;
  modal.hidden = true;
  document.body.classList.remove('law-reference-open');
  if (lawModalSectionCleanup) { lawModalSectionCleanup(); lawModalSectionCleanup = null; }
  $('#law-reference-body').innerHTML = '';
  const previousFocus = lawReferencePreviousFocus;
  lawReferencePreviousFocus = null;
  if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
}

async function openLawReferenceModal(lawId, anchorId = null, trigger = null, showFull = false) {
  const law = state.content.lawsById?.[lawId];
  const modal = $('#law-reference-modal');
  const body = $('#law-reference-body');
  if (!law || !modal || !body) return;
  lawReferencePreviousFocus = trigger || document.activeElement;
  $('#law-reference-title').textContent = law.title;
  $('#law-reference-subtitle').textContent = `${law.legalReference || ''}${law.versionDate ? ` · versión ${law.versionDate}` : ''}`;
  body.innerHTML = '<p>Cargando texto jurídico…</p>';
  modal.hidden = false;
  document.body.classList.add('law-reference-open');
  $('#law-reference-close').focus();
  try {
    const response = await fetch(`data/laws/${lawDisplayFile(law, showFull)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const source = await response.text();
    const parsed = new DOMParser().parseFromString(source, 'text/html');
    const main = parsed.querySelector('main') || parsed.body;
    main.querySelectorAll('script, style').forEach(node => node.remove());
    normaliseLawLabels(main);
    const previousFullState = lawShowFullText;
    lawShowFullText = showFull;
    body.innerHTML = `${renderLawContext(law)}${lawBodyForStudy(main, law, showFull).innerHTML}`;
    lawShowFullText = previousFullState;
    body.querySelector('[data-toggle-law-full]')?.addEventListener('click', () => {
      openLawReferenceModal(law.lawId, anchorId, trigger, !showFull);
    });
    body.insertAdjacentHTML('beforeend', '<div class="law-section-nav law-section-nav-modal"><button class="secondary" type="button" data-law-section="prev" aria-label="Apartado anterior">↑</button><span data-law-section="label">Apartado 1</span><button class="secondary" type="button" data-law-section="next" aria-label="Apartado siguiente">↓</button></div>');
    setupLawSectionNavigation(body, body, body.querySelector('.law-section-nav-modal'));
    const target = anchorId
      ? Array.from(body.querySelectorAll('[id]')).find(node => node.id === anchorId)
      : null;
    body.querySelectorAll('.law-ref-highlight').forEach(node => node.classList.remove('law-ref-highlight'));
    if (target) {
      target.classList.add('law-ref-highlight');
      window.requestAnimationFrame(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    } else body.scrollTop = 0;
  } catch (error) {
    body.innerHTML = `<p>No se pudo cargar esta ley: ${escapeHtml(error.message)}</p>`;
  }
}

function navigateStudyDocument(event) {
  const id = event.currentTarget.dataset.studyNavigate;
  if (id) openStudyDocument(id);
}

function openGuide() {
  const dialog = $('#orientation-guide');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function closeGuide() {
  const dialog = $('#orientation-guide');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

const storyWorldCopy = {
  U01: { title: 'Constitución y organización del Estado', description: 'La base institucional: derechos, poderes del Estado, Gobierno y organización territorial.', focus: 'Constitución, Corona, Cortes, Gobierno y comunidades autónomas.' },
  U05: { title: 'Empleo público y IV Convenio Único', description: 'Cómo se organiza el empleo público y cómo se regulan las condiciones del personal laboral de la AGE.', focus: 'Clases de personal, selección, incompatibilidades, jornada, permisos y IV Convenio Único.' },
  U15: { title: 'Espacio escénico y técnica', description: 'El vocabulario y los elementos técnicos que forman un espacio de representación.', focus: 'Escenografía, maquinaria, iluminación, sonido, vídeo, vestuario y seguridad técnica.' },
  U03: { title: 'Derecho administrativo y procedimiento', description: 'Cómo actúa la Administración y cómo se tramita un expediente.', focus: 'Fuentes, actos, procedimiento, plazos, organización administrativa y actividad del INAEM.' },
  U02: { title: 'Unión Europea', description: 'Las instituciones europeas y las normas que permiten entender sus decisiones.', focus: 'Tratados, instituciones y fuentes del Derecho de la Unión Europea.' },
  U07: { title: 'INAEM y sus centros', description: 'La organización actual del INAEM y la función de sus centros culturales.', focus: 'Reforma de 2025, órganos del INAEM y estatutos de sus principales centros.' },
  U06: { title: 'Relación laboral y conflicto colectivo', description: 'La relación entre empresa y trabajador y las herramientas de representación y conflicto.', focus: 'Contrato de trabajo, representación laboral, sindicatos, huelga y conflictos colectivos.' },
  U04: { title: 'Contratación pública y Estatuto del Artista', description: 'Cómo se contrata en el sector público y qué particularidades tiene el trabajo artístico.', focus: 'Contratos públicos, relación laboral artística y régimen temporal de las normas.' },
  U08: { title: 'Historia de las artes', description: 'Las principales etapas, obras y conceptos de teatro, música, danza, circo y artes visuales.', focus: 'Hechos y conceptos de historia artística, con preguntas de identificación y clasificación.' },
  U10: { title: 'Producción, políticas y economía de la cultura', description: 'Cómo se produce un proyecto cultural y cómo se organiza el sector cultural.', focus: 'Producción, políticas culturales, tercer sector, economía y modelos de gestión.' },
  U18: { title: 'Prevención de riesgos laborales', description: 'Cómo detectar y prevenir riesgos en un espacio de trabajo y en un espectáculo.', focus: 'Seguridad escénica, prevención, autoprotección, carga mental, estrés y riesgos psicosociales.' },
  U13: { title: 'Públicos, comunicación y programación', description: 'Cómo conocer a los públicos, comunicar una propuesta y construir una programación.', focus: 'Audiencias, marketing cultural, comunicación, mediación y criterios de programación.' },
  U12: { title: 'Planificación estratégica y estadística', description: 'Cómo convertir una idea cultural en un plan medible y evaluable.', focus: 'Diagnóstico, objetivos, indicadores, evaluación y estadísticas culturales.' },
  U14: { title: 'Financiación, mecenazgo y propiedad intelectual', description: 'De dónde salen los recursos para un proyecto cultural y qué derechos protegen sus contenidos.', focus: 'Financiación, subvenciones, mecenazgo, derechos de autor y contenidos digitales.' },
  U16: { title: 'Dirección de escenario', description: 'La coordinación práctica de equipos, avisos y cambios durante un espectáculo.', focus: 'Regiduría, libro de regiduría, giras, adaptación de espacios y coordinación de equipos.' },
  U11: { title: 'Derechos culturales, género y accesibilidad', description: 'Cómo hacer que la cultura sea igualitaria, accesible y respetuosa con la diversidad.', focus: 'Derechos culturales, igualdad, discapacidad, accesibilidad universal y sostenibilidad.' },
  U09: { title: 'Patrimonio y museos', description: 'Cómo se protege el patrimonio y cómo funcionan los museos públicos.', focus: 'Patrimonio histórico, patrimonio inmaterial y museos de titularidad estatal.' },
  U19: { title: 'Gestión económica y convenios', description: 'Cómo se presupuestan, financian y controlan las actividades de una entidad pública cultural.', focus: 'Presupuesto, subvenciones, convenios y estructura económica del INAEM.' },
  U17: { title: 'Tecnología aplicada', description: 'Las herramientas digitales que apoyan la producción y la gestión cultural.', focus: 'Ofimática, software de gestión, vídeo, redes y tecnologías aplicadas a la escena.' }
};

const storyEncouragements = [
  'Paso pequeño, porcentaje real. Esto es justo cómo se gana una oposición.',
  'Bien: estás cambiando volumen por dirección. Cada mundo cerrado pesa.',
  'No hace falta correr: hace falta avanzar sobre lo que realmente entra.',
  'Buen camino. La app te está marcando el terreno, no ruido.',
  'Cada tema superado reduce incertidumbre. Esa es la partida.',
  'Seguimos con bisturí: estudiar menos cosas, pero las que cuentan.'
];

function storyProgressMetrics(units) {
  const completedTopicWeight = state.progress.completedTopics
    .filter(topicId => state.content.topicsById[topicId])
    .reduce((total, topicId) => total + topicExamWeight(topicId), 0);
  const completedUnitWeight = units
    .filter(unit => state.progress.completedUnits.includes(unit.id))
    .reduce((total, unit) => total + unitExamWeight(unit), 0);
  return {
    completedTopicWeight: Math.min(100, completedTopicWeight),
    completedUnitWeight: Math.min(100, completedUnitWeight)
  };
}

function renderStoryProgressPanel(units, completedOfficialTopics) {
  const panel = $('#story-progress-panel');
  if (!panel) return;
  const { completedTopicWeight, completedUnitWeight } = storyProgressMetrics(units);
  const readingProgress = allReadingProgress(units);
  const completedUnits = state.progress.completedUnits.length;
  const messageIndex = Math.floor((Date.now() / 1000 / 60) + completedOfficialTopics + completedUnits) % storyEncouragements.length;
  const topicPercent = formatExamWeight(completedTopicWeight);
  const unitPercent = formatExamWeight(completedUnitWeight);
  panel.innerHTML = `
    <div class="story-progress-copy">
      <strong>Progreso real del temario</strong>
      <span>${completedUnits} mundos superados equivalen a ${unitPercent} del examen. Por temas, llevas trabajado ${topicPercent}.</span>
      <em>${escapeHtml(storyEncouragements[messageIndex])}</em>
    </div>
    <div class="story-progress-meter" aria-label="Progreso ponderado por peso del examen">
      <span style="width: ${Math.max(0, Math.min(100, completedTopicWeight))}%"></span>
    </div>
    <div class="story-progress-stats">
      <span>${completedOfficialTopics}/60 temas</span>
      <span>${completedUnits}/${units.length} mundos</span>
      <span>${readingProgress.read}/${readingProgress.total} lecturas</span>
      <span>${topicPercent} del examen por temas</span>
    </div>`;
}

function renderStoryGeneralGuides() {
  const panel = $('#story-general-guides');
  if (!panel) return;
  const documentIds = state.content.historyReading?.generalDocumentIds || [];
  const documents = documentIds.map(id => studyDocumentById(id)).filter(Boolean);
  if (!documents.length) {
    panel.hidden = true;
    panel.innerHTML = '';
    return;
  }
  panel.hidden = false;
  panel.innerHTML = `
    <div class="story-general-guides-copy">
      <strong>Antes de empezar</strong>
      <span>Estas guías son generales: explican el camino completo y no forman parte de una unidad concreta.</span>
    </div>
    <div class="story-general-guides-list">
      ${documents.map(document => `
        <button class="story-general-guide" type="button" data-story-guide="${escapeHtml(document.id)}">
          <span>${escapeHtml(studyDocumentTypeLabel(document))}</span>
          <strong>${escapeHtml(document.title)}</strong>
          <small>${escapeHtml(document.summary)}</small>
        </button>`).join('')}
    </div>`;
}

function renderPriorityStudy() {
  const panel = $('#priority-study');
  const priority = state.content.historyReading?.priorityStudy;
  if (!panel) return;
  panel.hidden = !priority;
  if (!priority) return;
  panel.innerHTML = `<span class="priority-badge">${escapeHtml(priority.label)}</span>
    <strong>Patrimonio inmaterial y propiedad intelectual</strong>
    <p>${escapeHtml(priority.description)}</p>
    <div class="priority-actions"><button class="secondary compact-action" type="button" data-priority-unit="U09">Patrimonio inmaterial</button><button class="secondary compact-action" type="button" data-priority-unit="U14">Propiedad intelectual</button><button class="secondary compact-action" type="button" data-priority-practical>Supuesto y resolución</button></div>`;
  panel.querySelectorAll('[data-priority-unit]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.priorityUnit;
    state.expandedUnits.add(id);
    openHomePanel('home-story');
    renderStory();
    document.querySelector(`[data-story-unit="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  panel.querySelector('[data-priority-practical]').addEventListener('click', () => openStudyDocument('practico-patrimonio-derechos'));
}

function renderStory() {
  const units = orderedUnits();
  renderPriorityStudy();
  const storyIntro = document.querySelector('#home-story .story-heading p');
  if (storyIntro) storyIntro.textContent = readingAccessOpen(state.content.historyReading)
    ? 'Lecturas abiertas en los 19 mundos: puedes abrir y marcar cualquier ley o ficha sin aprobar los mundos anteriores. El orden es una recomendación. Los tests conservan sus requisitos dentro de cada mundo; abrir una lectura no la marca como leída ni aprobada.'
    : 'Ruta secuencial de 19 mundos. Lee el material, supera los temas y el final. Patrimonio inmaterial y propiedad intelectual tienen acceso prioritario.';
  if (!state.storyExpansionInitialized) {
    const activeUnit = units.find((unit, index) => unitIsUnlocked(index) && !unitCleared(state.progress, unit.id));
    if (activeUnit) state.expandedUnits.add(activeUnit.id);
    state.storyExpansionInitialized = true;
  }
  const completedOfficialTopics = state.progress.completedTopics
    .filter(topicId => state.content.topicsById[topicId]).length;
  const cleanStoryProgress = $('#story-progress-summary');
  if (cleanStoryProgress) cleanStoryProgress.textContent = `${state.progress.completedUnits.length}/19 mundos \u00b7 ${completedOfficialTopics}/60 temas`;
  renderStoryProgressPanel(units, completedOfficialTopics);
  renderStoryGeneralGuides();
  $('#unit-list').innerHTML = units.map((unit, unitIndex) => {
    const world = storyWorldCopy[unit.id] || {};
    const status = unitStatus(unit, unitIndex);
    const completedTopics = unit.topicIds.filter(topicId => state.progress.completedTopics.includes(topicId)).length;
    const expanded = state.expandedUnits.has(unit.id);
    const topics = unit.topicIds.map((topicId, topicIndex) => {
      const topic = state.content.topicsById[topicId];
      const completed = state.progress.completedTopics.includes(topicId);
      const unlocked = topicIsUnlocked(unit, unitIndex, topicIndex);
      const questionCount = topicQuestionCount(topicId);
      const editorialRules = state.content.rulesByTopic[topicId] || [];
      const available = unlocked && questionCount > 0;
      const stateLabel = completed
        ? 'Superado'
        : priorityTopics(state.content.historyReading, unit.id).includes(topicId)
          ? `Prioritario · acceso abierto · ${questionCount} preguntas`
        : unitIsUnlocked(unitIndex) && !unitReadingGatePassed(unit)
          ? 'Lee el material primero'
        : !unlocked
          ? 'Bloqueado'
          : questionCount
            ? `${questionCount} preguntas disponibles`
            : 'Contenido y preguntas pendientes';
      return `
        <li class="story-topic ${completed ? 'is-complete' : ''} ${!unlocked ? 'is-locked' : ''}">
          <div>
            <span>${escapeHtml(topicLabel(topic))} · ${escapeHtml(formatExamWeight(topicExamWeight(topicId)))} del examen</span>
            <strong>${escapeHtml(topic.title)}</strong>
            <small>${escapeHtml(stateLabel)}</small>
            ${storyDeferControl('historia-tema', topicId)}
            ${editorialRules.map(rule => `
              <aside class="editorial-alert is-${escapeHtml(rule.severity)}">
                <strong>${escapeHtml(rule.title)}</strong>
                <span>${escapeHtml(rule.summary)}</span>
              </aside>`).join('')}
          </div>
          <button
            class="topic-action"
            data-story-topic="${escapeHtml(topicId)}"
            data-unit-id="${escapeHtml(unit.id)}"
            ${available ? '' : 'disabled'}
          >${completed ? 'Repetir' : 'Empezar'}</button>
        </li>`;
    }).join('');
    const reading = unitReading(unit);
    const unitScope = unitStudyScope(unit.id);
    const readingLaws = (reading.lawIds || [])
      .map(lawId => state.content.lawsById[lawId])
      .filter(Boolean);
    const readingDocs = (reading.documentIds || [])
      .map(documentId => studyDocumentById(documentId))
      .filter(Boolean);
    const hasReading = readingLaws.length || readingDocs.length;
    const readingProgress = unitReadingProgress(unit);
    const canMarkReading = unitIsUnlocked(unitIndex);
    const readingTitle = readingLaws.length && !readingDocs.length ? '1. Lee la legislación' : '1. Lee el material de estudio';
    const readingBlock = hasReading
      ? `<div class="unit-reading ${unitIsRead(unit) ? 'is-complete' : ''}">
          <div><strong>${escapeHtml(readingTitle)}</strong><small>${unitIsRead(unit) ? 'Todo el material de este mundo está marcado como leído.' : `${readingProgress.read}/${readingProgress.total} lecturas marcadas. Abre cada norma o fuente y márcala al terminar.`}</small></div>
          <div class="unit-law-links">
            ${readingLaws.map(law => {
              const itemId = `law:${law.lawId}`;
              const read = readingItemIsRead(unit, itemId);
              const canToggleReading = canMarkReading || read;
              const explanation = state.content.simpleExplanations?.[law.lawId] || '';
              const lawScope = lawStudyScope(law.lawId);
              const excluded = lawExcludedFromTest(state.content.studyScope, law.lawId);
              const lawWeight = excluded ? 0 : lawExamWeight(law.lawId);
              return `<article class="unit-law-link is-law ${read ? 'is-read' : ''}">
                <span class="reading-type">Legislación</span>${studyScopeBadge(lawStudyScope(law.lawId))}
                <strong>${escapeHtml(law.title)}</strong>
                ${explanation ? `<small>${escapeHtml(explanation)}</small>` : ''}
                <details class="unit-law-intro">
                  <summary>Antes de leer</summary>
                  <div><strong>Qué regula</strong><p>${escapeHtml(explanation || law.title)}</p></div>
                  <div><strong>${excluded ? 'Por qué no entra' : 'Por qué entra'}</strong><p>${excluded ? escapeHtml(lawScope.study) : 'Esta norma forma parte del material asociado a este mundo y sus preguntas.'}</p></div>
                  <div><strong>En qué fijarte</strong><p>${escapeHtml(lawScope.study)}${lawWeight ? ` Aporta aproximadamente un ${formatExamWeight(lawWeight)} del examen.` : ''}</p></div>
                </details>
                <div class="unit-reading-actions">
                  <button class="secondary compact-action" type="button" data-story-law-open="${escapeHtml(law.lawId)}">Abrir</button>
                  ${excluded ? '<span class="excluded-reading-note">Fuera del test · no es lectura obligatoria</span>' : `<button class="secondary compact-action mark-read-action" type="button" data-mark-reading-item="${escapeHtml(itemId)}" data-reading-unit="${escapeHtml(unit.id)}" aria-pressed="${read ? 'true' : 'false'}" ${canToggleReading ? '' : 'disabled'}>${read ? 'Quitar leído' : canMarkReading ? 'Marcar leído' : 'Bloqueado'}</button>`}
                </div>
              </article>`;
            }).join('')}
            ${readingDocs.map(document => {
              const itemId = `doc:${document.id}`;
              const read = readingItemIsRead(unit, itemId);
              const canToggleReading = canMarkReading || read;
              return `<article class="unit-law-link is-study-doc ${read ? 'is-read' : ''}">
                <span class="reading-type">${escapeHtml(studyDocumentTypeLabel(document))}</span>${studyScopeBadge(documentStudyScope(document.id))}
                <strong>${escapeHtml(document.title)}</strong>
                <small>${escapeHtml(document.summary)}</small>
                <div class="unit-reading-actions">
                  <button class="secondary compact-action" type="button" data-story-doc-open="${escapeHtml(document.id)}">${escapeHtml(studyDocumentActionLabel(document))}</button>
                  <button class="secondary compact-action mark-read-action" type="button" data-mark-reading-item="${escapeHtml(itemId)}" data-reading-unit="${escapeHtml(unit.id)}" aria-pressed="${read ? 'true' : 'false'}" ${canToggleReading ? '' : 'disabled'}>${read ? 'Quitar leído' : canMarkReading ? 'Marcar leído' : 'Bloqueado'}</button>
                </div>
              </article>`;
            }).join('')}
          </div>
        </div>`
      : `<div class="unit-reading is-reference"><div><strong>Material de estudio</strong><small>Esta unidad está pendiente de asociar a lecturas concretas.</small></div></div>`;
    const finalAvailable = unitTopicsCompleted(unit) && unitQuestionCount(unit) > 0;
    const statusLabel = status === 'completed' ? 'Superada' : status === 'active' ? readingAccessOpen(state.content.historyReading) ? 'Disponible' : 'En curso' : 'Bloqueada';
    return `
      <article class="story-unit is-${status}" data-story-unit="${escapeHtml(unit.id)}">
        <button class="unit-toggle" data-toggle-unit="${escapeHtml(unit.id)}" aria-expanded="${expanded}">
          <span class="unit-order">${unitIndex + 1}</span>
          <span class="unit-title">
            <small>${escapeHtml(formatExamWeight(unitExamWeight(unit)))} del examen · ${statusLabel}</small>
            <strong>${escapeHtml(world.title || unit.title)}</strong>
            ${priorityTopics(state.content.historyReading, unit.id).length ? '<span class="priority-badge">Nuevo · estudio prioritario · acceso abierto</span>' : ''}
            <span>${escapeHtml(world.description || unit.description)}</span>
            <span class="unit-study-scope">${studyScopeBadge(unitScope)} ${escapeHtml(unitScope.study)}</span>
            <small class="unit-focus">${escapeHtml(world.focus || '')}</small>
          </span>
          <span class="unit-progress"><b>${completedTopics}/${unit.topicIds.length}</b><small>${readingProgress.read}/${readingProgress.total} lecturas</small></span>
        </button>
        <div class="unit-body" ${expanded ? '' : 'hidden'}>
          ${renderUnitStudyBrief(unit, reading)}
          ${readingBlock}
          <ol class="story-topics">${topics}</ol>
          <div class="unit-final">
            <div>
              <strong>Cuestionario final de la unidad</strong>
              <small>${state.progress.completedUnits.includes(unit.id) ? 'Unidad superada; puedes repetirlo.' : finalAvailable ? 'Temas aprobados o aplazados; prueba final disponible.' : 'Se desbloquea al aprobar o dejar pendientes los temas.'}</small>
            </div>
            <button
              class="secondary"
              data-unit-quiz="${escapeHtml(unit.id)}"
              ${finalAvailable ? '' : 'disabled'}
            >${state.progress.completedUnits.includes(unit.id) ? 'Repetir final' : 'Hacer final'}</button>
          </div>
          ${storyDeferControl('historia-unidad', unit.id)}
        </div>
      </article>`;
  }).join('');

  document.querySelectorAll('#unit-list .story-unit').forEach((node, unitIndex) => {
    const unit = units[unitIndex];
    const label = node.querySelector('.unit-title > small');
    if (label && unit) label.textContent = `Mundo ${unitIndex + 1} de ${units.length} \u00b7 ${formatExamWeight(unitExamWeight(unit))} del examen \u00b7 ${unitStatus(unit, unitIndex) === 'completed' ? 'Superada' : unitStatus(unit, unitIndex) === 'active' ? readingAccessOpen(state.content.historyReading) ? 'Disponible' : 'En curso' : 'Bloqueada'}`;
    node.querySelectorAll('.story-topic').forEach((topicNode, topicIndex) => {
      const topicId = unit?.topicIds?.[topicIndex];
      const topicLabel = topicNode.querySelector('small');
      if (!topicId || !topicLabel) return;
      const completed = state.progress.completedTopics.includes(topicId);
      const unlocked = topicIsUnlocked(unit, unitIndex, topicIndex);
      const available = unlocked && topicQuestionCount(topicId) > 0;
      topicLabel.textContent = completed ? 'Superado' : priorityTopics(state.content.historyReading, unit.id).includes(topicId) ? `Prioritario · acceso abierto · ${topicQuestionCount(topicId)} preguntas` : !unlocked ? 'Bloqueado' : !unitReadingGatePassed(unit) && unitIsUnlocked(unitIndex) ? 'Lee el material primero' : available ? `${topicQuestionCount(topicId)} preguntas disponibles` : 'Contenido y preguntas pendientes';
    });
  });
  document.querySelectorAll('[data-toggle-unit]').forEach(button => button.addEventListener('click', () => {
    const unitId = button.dataset.toggleUnit;
    if (state.expandedUnits.has(unitId)) state.expandedUnits.delete(unitId);
    else state.expandedUnits.add(unitId);
    renderStory();
  }));
  document.querySelectorAll('[data-story-topic]:not(:disabled)').forEach(button => button.addEventListener('click', () => {
    start('historia-tema', button.dataset.storyTopic, 'aleatorio', button.dataset.unitId);
  }));
  document.querySelectorAll('[data-story-law-open]').forEach(button => button.addEventListener('click', () => {
    openLawDocument(button.dataset.storyLawOpen, null, true);
  }));
  document.querySelectorAll('[data-story-doc-open]').forEach(button => button.addEventListener('click', () => {
    openStudyDocument(button.dataset.storyDocOpen);
  }));
  document.querySelectorAll('[data-story-guide]').forEach(button => button.addEventListener('click', () => {
    openStudyDocument(button.dataset.storyGuide);
  }));
  document.querySelectorAll('[data-mark-reading-item]').forEach(button => button.addEventListener('click', () => {
    toggleReadingItem(button.dataset.readingUnit, button.dataset.markReadingItem);
    renderStory();
  }));
  document.querySelectorAll('[data-unit-quiz]:not(:disabled)').forEach(button => button.addEventListener('click', () => {
    start('historia-unidad', button.dataset.unitQuiz, 'aleatorio', button.dataset.unitQuiz);
  }));
}

function announce(message) {
  const notice = $('#home-notice');
  notice.textContent = message;
  notice.hidden = !message;
}

function modeLabel() {
  if (state.mode === 'historia-tema') {
    const topic = state.content.topicsById[state.topicId];
    return `Historia · ${topicLabel(topic)}`;
  }
  if (state.mode === 'historia-unidad') {
    return `Historia · Final · ${state.content.unitsById[state.unitId].title}`;
  }
  if (state.mode === 'examen') {
    return state.examType === 'historico' ? 'Exámenes históricos oficiales' : 'Examen aleatorio';
  }
  if (state.mode === 'repaso') return 'Repaso inteligente';
  if (state.mode === 'libre' && state.freeFilters && (state.freeFilters.unitId || state.freeFilters.topicId || (state.freeFilters.sourceType && state.freeFilters.sourceType !== 'all'))) return 'Libre · filtrada';
  return 'Libre';
}

function activeHistoryUnit() {
  if (state.unitId) return state.content.unitsById?.[state.unitId] || orderedUnits().find(unit => unit.id === state.unitId);
  return currentHistoryUnitId()
    ? state.content.unitsById?.[currentHistoryUnitId()] || orderedUnits().find(unit => unit.id === currentHistoryUnitId())
    : null;
}

function historyBriefForCurrentQuiz() {
  if (!state.mode?.startsWith('historia')) return null;
  const unit = activeHistoryUnit();
  if (!unit) return null;
  const unitScope = unitStudyScope(unit.id);
  const passThreshold = state.content.studyPlan?.historyRules?.passThreshold || 0.7;
  const passPercent = Math.round(passThreshold * 100);
  const requiredAnswers = Math.ceil(state.questions.length * passThreshold);
  if (state.mode === 'historia-tema') {
    const topic = state.content.topicsById[state.topicId];
    if (!topic) return null;
    const stats = state.questions
      .map(question => state.progress.questionStats?.[question.id] || {})
      .reduce((acc, item) => ({
        wrong: acc.wrong + (Number(item.incorrect) || 0),
        blank: acc.blank + (Number(item.blank) || 0)
      }), { wrong: 0, blank: 0 });
    const sourceHint = unitScope.status === 'support'
      ? 'Responde conceptos y hechos verificables; no hace falta citar artículos.'
      : unitScope.status === 'partial'
        ? 'Céntrate en el alcance marcado, no en memorizar la norma completa.'
        : 'Fíjate en definiciones, órganos, plazos y diferencias literales.';
    const weakHint = stats.wrong || stats.blank
      ? `${stats.wrong + stats.blank} respuesta(s) previa(s) de este test ya aparecen como fallo o blanco: léelas despacio.`
      : 'Primera vuelta limpia: si dudas, márcala y vuelve desde Repaso.';
    return {
      kicker: `${topicLabel(topic)} · ${formatExamWeight(topicExamWeight(topic.id))} del examen`,
      title: 'Antes de contestar',
      points: [
        `Objetivo: al menos ${requiredAnswers} de ${state.questions.length} y responder todas para avanzar (mínimo ${passPercent}%).`,
        sourceHint,
        weakHint
      ]
    };
  }
  return {
    kicker: `${unit.title} · ${formatExamWeight(unitExamWeight(unit))} del examen`,
    title: 'Antes del final del mundo',
    points: [
      'Esto mezcla los temas ya superados: no es para correr, es para consolidar.',
      unitScope.study,
      `Mínimo: ${requiredAnswers} de ${state.questions.length} y ninguna en blanco para desbloquear el siguiente mundo.`
    ]
  };
}

function renderHistoryBrief() {
  const panel = $('#history-brief');
  if (!panel) return;
  const brief = historyBriefForCurrentQuiz();
  if (!brief || !state.quizIntroPending || state.index > 0) {
    panel.hidden = true;
    panel.innerHTML = '';
    return false;
  }
  panel.innerHTML = `
    <span>${escapeHtml(brief.kicker)}</span>
    <strong>${escapeHtml(brief.title)}</strong>
    <ul>${brief.points.map(point => `<li>${escapeHtml(point)}</li>`).join('')}</ul>
    <button class="primary history-brief-action" type="button" data-start-history-test>Empezar test</button>`;
  panel.hidden = false;
  panel.querySelector('[data-start-history-test]')?.addEventListener('click', () => {
    state.quizIntroPending = false;
    renderQuestion();
  });
  return true;
}

function setQuizBodyHidden(hidden) {
  ['#question-origin', '#question-context', '#question-text', '#options', '#feedback'].forEach(selector => {
    const node = $(selector);
    if (!node) return;
    node.hidden = hidden;
    if (hidden && (selector === '#question-text' || selector === '#options')) node.innerHTML = '';
  });
  const tools = document.querySelector('.question-tools');
  const actions = document.querySelector('.actions');
  if (tools) tools.hidden = hidden;
  if (actions) actions.hidden = hidden;
}

function resumeActiveSession() {
  const saved = state.progress.activeSession;
  if (!saved?.questionIds?.length) return;
  const questionById = Object.fromEntries(state.content.questions.map(question => [question.id, question]));
  const questions = saved.questionIds.map(id => questionById[id]).filter(Boolean);
  if (!questions.length || questions.length !== saved.questionIds.length) {
    clearActiveSession();
    announce('La sesión guardada ya no coincide con el banco actual y se ha descartado.');
    return;
  }
  state.mode = saved.mode;
  state.topicId = saved.topicId || null;
  state.unitId = saved.unitId || null;
  state.examType = saved.examType || 'aleatorio';
  state.questions = questions;
  state.responses = Array.isArray(saved.responses) ? saved.responses : [];
  state.sessionNotice = saved.sessionNotice || '';
  state.index = Math.min(Number(saved.index) || 0, questions.length - 1);
  state.correct = Number(saved.correct) || 0;
  state.answered = Number(saved.answered) || 0;
  state.blank = Number(saved.blank) || 0;
  state.freeFilters = saved.freeFilters || {};
  state.quizIntroPending = false;
  $('#mode-label').textContent = modeLabel();
  renderQuestion();
  show('quiz');
}

function start(mode, targetId = null, examType = 'aleatorio', unitId = null, excludeQuestionIds = []) {
  state.mode = mode;
  state.topicId = mode === 'historia-tema' ? targetId : null;
  state.unitId = unitId;
  state.examType = examType;
  state.freeFilters = mode === 'libre' && targetId && typeof targetId === 'object' ? targetId : {};
  const sampled = mode === 'repaso'
    ? sampleReviewQuestions()
    : sampleQuestions(state.content, mode, targetId, examType, excludeQuestionIds, state.progress.questionStats);
  state.questions = sampled.questions;
  state.responses = [];
  state.sessionNotice = sampled.notice || '';
  state.index = 0;
  state.correct = 0;
  state.answered = 0;
  state.blank = 0;
  state.quizIntroPending = mode?.startsWith('historia');
  if (mode === 'examen' && sampled.blocked) {
    announce(`El simulacro parcial se desbloquea al alcanzar el 50 % de cobertura. Ahora hay ${Math.round((sampled.coverage || 0) * 100)} % con preguntas de cuatro opciones.`);
    show('home');
    return;
  }
  if (!state.questions.length || (mode === 'examen' && sampled.blocked)) {
    announce(mode === 'repaso'
      ? 'Todavia no hay preguntas para repasar. Responde algunas en Libre o Historia y marca las dudosas.'
      : mode === 'libre' || mode === 'examen'
      ? 'Todavía no hay preguntas activas para este modo. El examen histórico oficial sigue disponible como opción independiente.'
      : 'Este tema todavía no tiene cuestionario. Queda visible en el itinerario para completarlo cuando incorporemos su corpus.');
    show('home');
    return;
  }
  announce('');
  $('#mode-label').textContent = modeLabel();
  renderQuestion();
  persistActiveSession();
  show('quiz');
}

function renderQuestion() {
  const question = state.questions[state.index];
  const quizNotice = $('#quiz-notice');
  quizNotice.textContent = state.sessionNotice;
  quizNotice.hidden = !state.sessionNotice;
  $('#question-count').textContent = `${state.index + 1} / ${state.questions.length}`;
  const showingIntro = renderHistoryBrief();
  setQuizBodyHidden(showingIntro);
  if (showingIntro) return;
  const origin = $('#question-origin');
  const isOfficial = question.source?.kind === 'official_exam' || question.origin?.type === 'official_exam';
  const historicalOrigin = question.origin && state.mode === 'examen' && state.examType === 'historico';
  origin.classList.toggle('is-official', isOfficial);
  if (isOfficial || historicalOrigin) {
    const details = isOfficial
      ? [question.origin?.label || question.origin?.examId || question.source?.reference, question.origin?.questionNumber ? `Pregunta ${question.origin.questionNumber}` : ''].filter(Boolean).join(' · ')
      : `${question.origin.label || 'Convocatoria anterior'} · Pregunta ${question.origin.questionNumber} · material histórico de comparación`;
    origin.innerHTML = `${isOfficial ? '<span class="official-question-badge">Pregunta oficial</span>' : ''}${details ? `<span>${escapeHtml(details)}</span>` : ''}`;
    origin.hidden = false;
  } else {
    origin.textContent = '';
    origin.hidden = true;
  }
  $('#question-text').textContent = question.prompt;
  const questionContext = $('#question-context');
  if (question.contexto) {
    questionContext.textContent = question.contexto;
    questionContext.hidden = false;
  } else {
    questionContext.textContent = '';
    questionContext.hidden = true;
  }
  $('#options').innerHTML = shuffledOptions(question.options)
    .map((option, index) => `<button class="option" data-option="${escapeHtml(option.id)}"><span class="option-letter" aria-hidden="true">${OPTION_LETTERS[index] || index + 1}</span><span class="option-text">${escapeHtml(option.text)}</span></button>`)
    .join('');
  $('#feedback').hidden = true;
  $('#next').hidden = true;
  $('#blank').hidden = false;
  $('#options').classList.remove('answered');
  $('#options').querySelectorAll('[data-option]').forEach(button => {
    button.addEventListener('click', () => {
      if ($('#options').classList.contains('answered')) advanceQuestion();
      else answer(button.dataset.option);
    });
  });
  renderQuestionTools();
  if (state.responses[state.index]) applyResponse(state.responses[state.index]);
}

function renderFeedback(response) {
  const question = state.questions[state.index];
  if (response.blank) {
    $('#feedback').innerHTML = `<strong>En blanco</strong><p>${escapeHtml(question.explanation || '')}</p>`;
    $('#feedback').hidden = false;
    return;
  }
  const right = response.optionId === question.correctOptionId;
  const technicalSupportSource = /(?:cncp-technical|inaem-m1-2022)\.html$/i.test(question.source?.file || '');
  const reference = technicalSupportSource ? 'Fuente técnica de apoyo' : question.source?.reference;
  const law = question.source ? state.content.lawsById[question.source.lawId] : null;
  const localSourceUrl = question.source?.file ? `data/${question.source.file}#${question.source.anchorId}` : null;
  const externalSourceLabel = question.source?.kind === 'referencia' ? 'Referencia externa' : 'Fuente oficial';
  let sourceLinks = law
    ? `<a href="data/laws/${escapeHtml(law.fullFile || law.file)}#${escapeHtml(question.source.anchorId || '')}" data-law-id="${escapeHtml(question.source.lawId)}" data-law-anchor="${escapeHtml(question.source.anchorId || '')}" data-law-original="true">Ver fuente</a>${question.source.url ? ` · <a href="${escapeHtml(question.source.url)}" target="_blank" rel="noreferrer">${externalSourceLabel}</a>` : ''}`
    : question.source?.url
      ? `${localSourceUrl ? `<a href="${escapeHtml(localSourceUrl)}" target="_blank" rel="noreferrer">Ver fuente</a> · ` : ''}<a href="${escapeHtml(question.source.url)}" target="_blank" rel="noreferrer">${externalSourceLabel}</a>`
      : '';
  if (!sourceLinks && localSourceUrl) {
    sourceLinks = `<a href="${escapeHtml(localSourceUrl)}" target="_blank" rel="noreferrer">Ver fuente</a>`;
  }
  const displayReference = law || (question.source?.kind && question.source.kind !== 'official_exam') ? reference : '';
  $('#feedback').innerHTML = `
    <strong>${right ? 'Correcto' : 'Revisa esta respuesta'}</strong>
    <p>${escapeHtml(question.explanation || '')}</p>
    ${displayReference ? `<small>${escapeHtml(displayReference)}${sourceLinks ? ` · ${sourceLinks}` : ''}</small>` : sourceLinks ? `<small>${sourceLinks}</small>` : ''}`;
  $('#feedback').hidden = false;
}

function applyResponse(response) {
  $('#options').classList.add('answered');
  $('#blank').hidden = true;
  const right = !response.blank && response.optionId === state.questions[state.index].correctOptionId;
  $('#options').querySelectorAll('.option').forEach(button => {
    button.title = 'Tocar para pasar a la siguiente pregunta';
    button.setAttribute('aria-label', `${button.textContent.trim()}. Tocar de nuevo para pasar a la siguiente pregunta`);
    if (!response.blank && button.dataset.option === state.questions[state.index].correctOptionId) button.classList.add('correct');
    if (!response.blank && button.dataset.option === response.optionId && response.optionId !== state.questions[state.index].correctOptionId) button.classList.add('wrong');
    if (!response.blank && button.dataset.option === response.optionId) {
      button.classList.add(right ? 'answer-pop-correct' : 'answer-shake-wrong');
      button.addEventListener('animationend', () => {
        button.classList.remove('answer-pop-correct', 'answer-shake-wrong');
      }, { once: true });
    }
  });
  renderFeedback(response);
  $('#next').hidden = false;
}

function advanceQuestion() {
  if (state.index + 1 < state.questions.length) {
    state.index += 1;
    renderQuestion();
    persistActiveSession();
  } else finish();
}

function answer(optionId) {
  if ($('#options').classList.contains('answered')) return;
  const question = state.questions[state.index];
  const right = optionId === question.correctOptionId;
  state.answered += 1;
  if (right) state.correct += 1;
  state.responses[state.index] = { questionId: question.id, optionId, blank: false, correct: right };
  recordQuestionResponse(question, state.responses[state.index]);
  applyResponse(state.responses[state.index]);
  persistActiveSession();
}

function blankAnswer() {
  if ($('#options').classList.contains('answered')) return;
  const question = state.questions[state.index];
  state.answered += 1;
  state.blank += 1;
  state.responses[state.index] = { questionId: question.id, optionId: null, blank: true, correct: false };
  recordQuestionResponse(question, state.responses[state.index]);
  applyResponse(state.responses[state.index]);
  persistActiveSession();
}

function currentHistoryUnitId() {
  if (state.unitId) return state.unitId;
  if (!state.topicId) return null;
  return orderedUnits().find(unit => unit.topicIds.includes(state.topicId))?.id || null;
}

function nextStoryTarget() {
  const units = orderedUnits();
  const unitId = currentHistoryUnitId();
  const unit = units.find(item => item.id === unitId);
  if (!unit) return null;
  if (state.mode === 'historia-tema') {
    const topicIndex = unit.topicIds.indexOf(state.topicId);
    const nextTopicId = unit.topicIds[topicIndex + 1];
    if (nextTopicId) return { kind: 'topic', unitId: unit.id, topicId: nextTopicId };
    if (unitTopicsCompleted(unit) && unitQuestionCount(unit) > 0) return { kind: 'unit-final', unitId: unit.id };
    return { kind: 'unit', unitId: unit.id };
  }
  if (state.mode === 'historia-unidad') {
    const unitIndex = units.findIndex(item => item.id === unit.id);
    const nextUnit = units[unitIndex + 1];
    return nextUnit ? { kind: 'unit', unitId: nextUnit.id } : null;
  }
  return null;
}

function openStoryAtUnit(unitId = null) {
  document.querySelectorAll('.home-panel').forEach(panel => { panel.hidden = panel.id !== 'home-story'; });
  if (unitId) state.expandedUnits.add(unitId);
  renderStory();
  renderProgress();
  show('home');
  if (unitId) {
    window.requestAnimationFrame(() => {
      [...document.querySelectorAll('[data-story-unit]')]
        .find(node => node.dataset.storyUnit === unitId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
}

function renderResultActions(passed) {
  const isHistory = state.mode?.startsWith('historia');
  const back = $('#back-home-result');
  const retry = $('#retry-result');
  const next = $('#next-story-result');
  back.textContent = isHistory ? 'Volver' : 'Volver al inicio';
  retry.hidden = !isHistory;
  next.hidden = !isHistory || !passed;
  document.getElementById('story-result-defer')?.replaceChildren();
  if (!isHistory) return;
  const target = passed ? nextStoryTarget() : null;
  retry.disabled = false;
  retry.classList.toggle('primary', !passed);
  retry.classList.toggle('secondary', passed);
  next.classList.toggle('primary', passed);
  next.classList.toggle('secondary', !passed);
  next.disabled = !target;
  next.textContent = target ? 'Siguiente bloque' : 'Historia completada';
  next.dataset.nextKind = target?.kind || '';
  next.dataset.nextUnit = target?.unitId || '';
  next.dataset.nextTopic = target?.topicId || '';
  let deferred = document.getElementById('story-result-defer');
  if (!deferred) {
    deferred = document.createElement('div');
    deferred.id = 'story-result-defer';
    $('#result-detail').after(deferred);
  }
  deferred.innerHTML = !passed ? storyDeferControl(state.mode, state.topicId || state.unitId) : '';
}

function retryHistoryResult() {
  const previousQuestionIds = state.questions.map(question => question.id);
  if (state.mode === 'historia-tema' && state.topicId) start('historia-tema', state.topicId, 'aleatorio', currentHistoryUnitId(), previousQuestionIds);
  else if (state.mode === 'historia-unidad' && state.unitId) start('historia-unidad', state.unitId, 'aleatorio', state.unitId, previousQuestionIds);
}

function continueStoryResult() {
  const next = $('#next-story-result');
  const kind = next.dataset.nextKind;
  const unitId = next.dataset.nextUnit;
  const topicId = next.dataset.nextTopic;
  if (!kind) return;
  if (kind === 'topic') start('historia-tema', topicId, 'aleatorio', unitId);
  else if (kind === 'unit-final') start('historia-unidad', unitId, 'aleatorio', unitId);
  else openStoryAtUnit(unitId);
}

function backFromResult() {
  if (state.mode?.startsWith('historia')) openStoryAtUnit(currentHistoryUnitId());
  else returnHome();
}

function finish() {
  const threshold = state.content.studyPlan.historyRules.passThreshold;
  const wrong = state.answered - state.correct - state.blank;
  const examConfig = state.content.examConfig.firstExercise;
  const isRandomExam = state.mode === 'examen' && state.examType !== 'historico';
  const points = isRandomExam
    ? examScore({ correct: state.correct, wrong, expectedQuestions: examConfig.questions, maximumPoints: examConfig.maximumPoints, penaltyFraction: penaltyFraction(examConfig.wrongAnswerPenalty) })
    : null;
  const accuracy = state.questions.length ? state.correct / state.questions.length : 0;
  const passed = state.mode.startsWith('historia')
    ? state.answered === state.questions.length && accuracy >= threshold
    : isRandomExam
      ? !state.sessionNotice && state.answered === state.questions.length && points >= examConfig.minimumPoints
      : true;
  if (state.mode.startsWith('historia')) recordStoryResult(state.progress, state.mode, state.topicId || state.unitId, passed);
  let detail = '';

  if (state.mode === 'historia-tema' && passed && state.topicId) {
    if (!state.progress.completedTopics.includes(state.topicId)) {
      state.progress.completedTopics.push(state.topicId);
    }
    detail = 'Has desbloqueado el siguiente tema de esta unidad.';
  } else if (state.mode === 'historia-unidad' && passed && state.unitId) {
    if (!state.progress.completedUnits.includes(state.unitId)) {
      state.progress.completedUnits.push(state.unitId);
    }
    const unitIndex = orderedUnits().findIndex(unit => unit.id === state.unitId);
    detail = readingAccessOpen(state.content.historyReading)
      ? orderedUnits().every(unit => state.progress.completedUnits.includes(unit.id))
        ? 'Has completado todo el modo Historia.'
        : 'Unidad superada. Puedes elegir otra lectura o volver a los temas pendientes.'
      : unitIndex + 1 < orderedUnits().length
        ? `Has desbloqueado la unidad ${unitIndex + 2}.`
        : 'Has completado todo el modo Historia.';
  } else if (state.mode.startsWith('historia')) {
    detail = `Necesitas al menos ${Math.ceil(state.questions.length * threshold)} aciertos de ${state.questions.length} y responder todas las preguntas para avanzar.`;
  }

  state.progress.answered += state.answered;
  state.progress.correct += state.correct;
  state.progress.incorrect += wrong;
  state.progress.currentTopicId = state.topicId;
  state.progress.currentUnitId = state.unitId;
  state.progress.lastMode = state.mode;
  state.progress.activeSession = null;
  state.progress = progressStore.save(state.progress);
  $('#result-title').textContent = passed ? 'Bloque superado' : 'Bloque para repasar';
  $('#result-summary').textContent = isRandomExam
    ? `${state.correct} aciertos, ${wrong} fallos y ${state.blank} en blanco. Puntuación: ${points.toFixed(2)} / ${examConfig.maximumPoints}.`
    : `${state.correct} aciertos de ${state.questions.length}.`;
  $('#result-detail').textContent = detail;
  $('#result-notice').textContent = state.sessionNotice;
  $('#result-notice').hidden = !state.sessionNotice;
  renderResultActions(passed);
  renderProgress();
  renderStory();
  show('result');
}

function returnHome() {
  document.querySelectorAll('.home-panel').forEach(panel => { panel.hidden = true; });
  renderStory();
  renderProgress();
  show('home');
}

function pauseSessionAndReturnHome() {
  persistActiveSession();
  announce('Sesión guardada. Puedes continuarla desde la portada.');
  returnHome();
}

function openHomePanel(panelId) {
  document.querySelectorAll('.home-panel').forEach(panel => { panel.hidden = panel.id !== panelId; });
  const panel = document.getElementById(panelId);
  if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderProgress() {
  $('#progress').textContent = `${state.progress.correct} aciertos · ${state.progress.completedUnits.length}/19 unidades`;
  renderResumeControl();
  renderHomeGuidance();
}

renderHomeMenu();
renderPracticalPanel();
renderExamChoicePanel();
renderFreePracticePanel();
renderOfficialStudyLink();
$('#start-free').addEventListener('click', openFreePracticePanel);
$('#app-home-link').addEventListener('click', returnHome);
$('#start-exam').addEventListener('click', openExamChoicePanel);
$('#auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  const email = $('#auth-email').value.trim().toLowerCase();
  const message = $('#auth-message');
  if (email !== allowedEmail) {
    message.textContent = 'Este correo no está autorizado para esta aplicación.';
    return;
  }
  message.textContent = 'Enviando el enlace de acceso…';
  try {
    await sendMagicLink(email);
    message.textContent = 'Enlace enviado. Revisa tu correo y vuelve a esta aplicación.';
  } catch (error) {
    message.textContent = `No se pudo enviar el enlace: ${error.message}`;
  }
});
$('#sign-out').addEventListener('click', async () => {
  await signOut();
});
$('#theme-toggle').addEventListener('click', cycleThemePreference);
$('#save-question').addEventListener('click', () => {
  const question = state.questions[state.index];
  if (question) toggleQuestionList('savedQuestionIds', question.id);
});
$('#doubt-question').addEventListener('click', () => {
  const question = state.questions[state.index];
  if (question) toggleQuestionList('doubtfulQuestionIds', question.id);
});
$('#resume-session').addEventListener('click', resumeActiveSession);
$('#discard-session').addEventListener('click', () => {
  clearActiveSession();
  announce('Sesión guardada descartada. El progreso acumulado se mantiene.');
});
$('#next').addEventListener('click', () => {
  advanceQuestion();
});
$('#blank').addEventListener('click', blankAnswer);
$('#pause-session').addEventListener('click', pauseSessionAndReturnHome);
$('#back-home-result').addEventListener('click', backFromResult);
$('#retry-result').addEventListener('click', retryHistoryResult);
$('#next-story-result').addEventListener('click', continueStoryResult);
$('#reset-progress').addEventListener('click', () => {
  state.progress = progressStore.reset();
  state.expandedUnits.clear();
  state.storyExpansionInitialized = false;
  announce('Progreso borrado.');
  renderProgress();
  renderStory();
});
$('#open-guide').addEventListener('click', () => openStudyDocument('readme'));
$('#close-guide').addEventListener('click', closeGuide);
$('#orientation-guide').addEventListener('click', event => {
  if (event.target === $('#orientation-guide')) closeGuide();
});
$('#study-category-grid').addEventListener('click', event => {
  const button = event.target.closest('[data-study-category]');
  if (button) openStudyCategory(button.dataset.studyCategory);
});
$('#study-catalog-list').addEventListener('click', event => {
  const button = event.target.closest('[data-study-doc]');
  if (button) openStudyDocument(button.dataset.studyDoc);
});
document.addEventListener('click', event => {
  const deferButton = event.target.closest('[data-defer-mode]');
  if (deferButton) {
    if (deferStoryTest(state.progress, deferButton.dataset.deferMode, deferButton.dataset.deferId)) {
      state.progress = progressStore.save(state.progress);
      const unitId = deferButton.dataset.deferMode === 'historia-unidad'
        ? deferButton.dataset.deferId : orderedUnits().find(unit => unit.topicIds.includes(deferButton.dataset.deferId))?.id;
      announce('Queda pendiente de repaso, no aprobado. Ya puedes seguir con el siguiente bloque.');
      openStoryAtUnit(unitId);
    }
    return;
  }
  const fontButton = event.target.closest('[data-reader-font]');
  if (fontButton) {
    event.preventDefault();
    event.stopPropagation();
    adjustReaderFont(Number(fontButton.dataset.readerFont || 0));
    return;
  }
  const lawLink = event.target.closest('a[data-law-id]');
  if (lawLink) {
    event.preventDefault();
    openLawReferenceModal(lawLink.dataset.lawId, lawLink.dataset.lawAnchor || null, lawLink, lawLink.dataset.lawOriginal === 'true');
    return;
  }
  const link = event.target.closest('a[href^="docs/"], a[href^="data/sources/"]');
  const href = link?.getAttribute('href') || '';
  const [file, anchor] = href.split('#');
  const documentItem = link && studyDocumentByFile(file);
  if (documentItem) {
    event.preventDefault();
    openStudyDocument(documentItem.id, anchor || null);
  }
});
$('#law-reference-close').addEventListener('click', closeLawReferenceModal);
$('#law-reference-modal').addEventListener('click', event => {
  if (event.target === $('#law-reference-modal')) closeLawReferenceModal();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('#law-reference-modal').hidden) closeLawReferenceModal();
});
$('#back-home-study-catalog').addEventListener('click', returnHome);
$('#study-back-catalog').addEventListener('click', () => openStudyCategory(activeStudyCategory));
$('#back-home-study').addEventListener('click', returnHome);
$('#study-prev').addEventListener('click', navigateStudyDocument);
$('#study-prev-bottom').addEventListener('click', navigateStudyDocument);
$('#study-next').addEventListener('click', navigateStudyDocument);
$('#study-next-bottom').addEventListener('click', navigateStudyDocument);
$('#law-catalog-grid').addEventListener('click', event => {
  const lawButton = event.target.closest('[data-law-id]');
  const studyButton = event.target.closest('[data-study-doc]');
  if (lawButton) openLawDocument(lawButton.dataset.lawId);
  if (studyButton) openStudyDocument(studyButton.dataset.studyDoc);
});
$('#back-home-laws').addEventListener('click', returnHome);
$('#law-back-catalog').addEventListener('click', () => {
  if (lawReturnToStory) {
    lawReturnToStory = false;
    returnHome();
    openHomePanel('home-story');
  } else openLawCatalog();
});
$('#back-home-law').addEventListener('click', returnHome);
document.querySelectorAll('[data-home-action]').forEach(button => button.addEventListener('click', () => {
  const action = button.dataset.homeAction;
  if (action === 'guide') openStudyDocument('guia-maria');
  else if (action === 'readme') openStudyDocument('readme');
  else if (action === 'practico') openHomePanel('home-practical');
  else if (action === 'back') returnHome();
  else if (action === 'story') openHomePanel('home-story');
  else if (action === 'review') start('repaso');
  else if (action === 'laws') { renderLawCatalog(); openLawCatalog(); }
  else if (action === 'official') openHomePanel('home-official');
}));
$('#home-guidance').addEventListener('click', event => {
  if (event.target.closest('#home-guidance-action')) handleHomeGuidanceAction();
});

applyTheme(themePreference);
applyReaderFont();
const colorSchemeQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
const updateSystemTheme = () => {
  if (themePreference === 'system') applyTheme(themePreference);
};
if (colorSchemeQuery?.addEventListener) colorSchemeQuery.addEventListener('change', updateSystemTheme);
else if (colorSchemeQuery?.addListener) colorSchemeQuery.addListener(updateSystemTheme);

Promise.all([loadContent(), initAuth()])
  .then(([content]) => {
    state.content = content;
    const appVersion = content.syllabus.app?.version || '0.0.0';
    $('#app-version').textContent = `v${appVersion}`;
    document.title = `M3 · v${appVersion}`;
    renderGuide();
    renderFreePracticeOptions();
    renderStudyLibrary();
    renderLawCatalog();
    renderStory();
    renderProgress();
    renderSessionUser();
    if (state.auth.user) { show('home'); setupOffline(); }
    else {
      if (state.auth.error) $('#auth-message').textContent = 'Necesitas iniciar sesión para sincronizar tu progreso.';
      show('auth');
    }
  })
  .catch(error => {
    $('#load-error').textContent = `No se pudo cargar el contenido: ${error.message}`;
    show('error');
  });

