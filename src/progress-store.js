const STORAGE_KEY = 'skeleton_progress_v1';
let remoteSync = null;

const emptyProgress = () => ({
  version: 3,
  completedTopics: [],
  completedUnits: [],
  readUnits: [],
  readItems: [],
  storyFailures: {},
  deferredTests: {},
  activeSession: null,
  questionStats: {},
  savedQuestionIds: [],
  doubtfulQuestionIds: [],
  practicalDraft: '',
  practicalChecklist: [],
  practicalPromptIndex: 0,
  currentTopicId: null,
  currentUnitId: null,
  answered: 0,
  correct: 0,
  incorrect: 0,
  lastMode: null,
  updatedAt: null
});

function normalize(progress = {}) {
  return {
    ...emptyProgress(),
    ...progress,
    version: 3,
    completedTopics: Array.isArray(progress.completedTopics) ? [...new Set(progress.completedTopics)] : [],
    completedUnits: Array.isArray(progress.completedUnits) ? [...new Set(progress.completedUnits)] : [],
    readUnits: Array.isArray(progress.readUnits) ? [...new Set(progress.readUnits)] : [],
    readItems: Array.isArray(progress.readItems) ? [...new Set(progress.readItems)] : [],
    storyFailures: progress.storyFailures && typeof progress.storyFailures === 'object' ? progress.storyFailures : {},
    deferredTests: progress.deferredTests && typeof progress.deferredTests === 'object' ? progress.deferredTests : {},
    activeSession: progress.activeSession && typeof progress.activeSession === 'object' ? progress.activeSession : null,
    questionStats: progress.questionStats && typeof progress.questionStats === 'object' ? progress.questionStats : {},
    savedQuestionIds: Array.isArray(progress.savedQuestionIds) ? [...new Set(progress.savedQuestionIds)] : [],
    doubtfulQuestionIds: Array.isArray(progress.doubtfulQuestionIds) ? [...new Set(progress.doubtfulQuestionIds)] : [],
    practicalDraft: typeof progress.practicalDraft === 'string' ? progress.practicalDraft : '',
    practicalChecklist: Array.isArray(progress.practicalChecklist) ? [...new Set(progress.practicalChecklist.map(Number).filter(Number.isFinite))] : [],
    practicalPromptIndex: Number.isInteger(Number(progress.practicalPromptIndex)) ? Number(progress.practicalPromptIndex) : 0
  };
}

function notify() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('m3-progress-saved'));
}

export const progressStore = {
  setRemoteSync(sync) {
    remoteSync = typeof sync === 'function' ? sync : null;
  },
  load() {
    try { return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')); } catch { return emptyProgress(); }
  },
  save(progress) {
    const next = { ...normalize(progress), updatedAt: new Date().toISOString(),
      _localRevision: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notify();
    if (remoteSync) {
      try { Promise.resolve(remoteSync(next)).catch(() => {}); } catch { /* local storage remains the fallback */ }
    }
    return next;
  },
  isPending() {
    const current = this.load();
    return !!current._localRevision && current._localRevision !== current._syncedRevision;
  },
  markSynced(revision) {
    const current = this.load();
    // Una respuesta de red antigua no puede dar por enviados avances nuevos.
    if (current._localRevision !== revision) return false;
    current._syncedRevision = revision;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    notify();
    return true;
  },
  reconcile(remote) {
    // Se lee DESPUÉS de la petición de red: puede haber nuevas respuestas
    // mientras llega la copia remota. El móvil con cambios pendientes manda.
    const local = this.load();
    if (this.isPending() || !remote || (local.updatedAt && Date.parse(local.updatedAt) >= (Date.parse(remote.updatedAt) || 0))) return local;
    const revision = `import-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const restored = { ...normalize(remote), _localRevision: revision, _syncedRevision: revision };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    notify();
    return restored;
  },
  reset() {
    return this.save(emptyProgress());
  }
};
