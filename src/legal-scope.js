// El material excluido sigue localizable, pero nunca bloquea el avance.
// No se escribe ni se migra el progreso de la persona usuaria.
export const lawExcludedFromTest = (studyScope, lawId) => studyScope?.laws?.[lawId]?.status === 'excluded';
export function requiredReadingItems(reading, studyScope) {
  return [
    ...(reading?.lawIds || []).filter(id => !lawExcludedFromTest(studyScope, id)).map(id => ({ id: `law:${id}`, kind: 'law', ref: id })),
    ...(reading?.documentIds || []).map(id => ({ id: `doc:${id}`, kind: 'doc', ref: id }))
  ];
}
