// Aplazar permite avanzar, pero nunca equivale a aprobar.
export const DEFER_AFTER_FAILURES = 3;
export const storyKey = (mode, id) => `${mode}:${id}`;
export const topicCleared = (progress, id) => progress.completedTopics.includes(id) || !!progress.deferredTests?.[storyKey('historia-tema', id)];
export const unitCleared = (progress, id) => progress.completedUnits.includes(id) || !!progress.deferredTests?.[storyKey('historia-unidad', id)];
// El acceso de lectura es independiente de los aprobados y no modifica progreso.
export const readingAccessOpen = reading => reading?.readingAccess === 'open';
// La excepción prioritaria se conserva para el modo secuencial y los tests destacados.
export const priorityTopics = (reading, unitId) => reading?.priorityStudy?.unitTopics?.[unitId] || [];
export const sequenceUnlocked = (progress, units, index) => index >= 0 && index < units.length && units.slice(0, index).every(unit => unitCleared(progress, unit.id));
export const unitAccessible = (progress, units, index, reading) => !!units[index] && (readingAccessOpen(reading) || sequenceUnlocked(progress, units, index) || priorityTopics(reading, units[index].id).length > 0);
export function canDefer(progress, mode, id) {
  const passed = mode === 'historia-tema' ? progress.completedTopics.includes(id) : progress.completedUnits.includes(id);
  return mode?.startsWith('historia-') && !!id && !passed && Number(progress.storyFailures?.[storyKey(mode, id)] || 0) >= DEFER_AFTER_FAILURES;
}
export function recordStoryResult(progress, mode, id, passed) {
  const key = storyKey(mode, id);
  progress.storyFailures ||= {};
  progress.deferredTests ||= {};
  if (passed) { delete progress.deferredTests[key]; progress.storyFailures[key] = 0; }
  else progress.storyFailures[key] = Number(progress.storyFailures[key] || 0) + 1;
}
export function deferStoryTest(progress, mode, id) {
  if (!canDefer(progress, mode, id)) return false;
  (progress.deferredTests ||= {})[storyKey(mode, id)] = true;
  return true;
}
