import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const json = async p => JSON.parse(await readFile(p, 'utf8'));
const save = (p, value) => writeFile(p, JSON.stringify(value, null, 2) + '\n');
// Mantener el formato editorial de entradas ajenas al cambio.
function replaceObject(text, key, value) {
  const marker = `"${key}":`, start = text.indexOf('{', text.indexOf(marker));
  assert.ok(start >= 0, key);
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return text.slice(0, start) + JSON.stringify(value, null, 2).replaceAll('\n', '\n    ') + text.slice(i + 1);
  }
  throw new Error(`Objeto no cerrado: ${key}`);
}
const cutoff = '2026-08-06';
const exclusion = 'NO ENTRA en el primer ejercicio. La nota del tribunal de 3 de diciembre de 2026 exige normativa publicada y en vigor el 6 de agosto de 2026. Esta reforma no estaba en vigor. Estudia el RD 1435/1985 con la reforma de 2022.';
const scope = await json('data/study-scope.json');
scope.statuses.excluded = { label: 'NO ENTRA · primer ejercicio', tone: 'excluded', description: exclusion };
scope.units.U04.study = 'LCSP y régimen laboral artístico vigente el 6 de agosto de 2026. El RD 607/2026 no entra en el primer ejercicio.';
scope.laws['rd-607-2026'] = { status: 'excluded', study: exclusion, examCutoffDate: cutoff, applicableLawId: 'rd-1435-1985' };
scope.laws['rd-1435-1985'].study = 'SÍ ENTRA: régimen laboral artístico vigente el 6 de agosto de 2026, con las modificaciones de 2022. Ámbito, contrato, duración, derechos, jornada, extinción y excepciones para personal técnico y auxiliar.';
await save('data/study-scope.json', scope);
const manifest = await json('data/laws/laws-manifest.json');
const oldLaw = manifest.laws.find(l => l.lawId === 'rd-1435-1985');
oldLaw.officialUrl = 'https://www.boe.es/buscar/act.php?id=BOE-A-1985-17303&p=20220323&tn=1';
oldLaw.legalReference = 'Real Decreto 1435/1985, de 1 de agosto, por el que se regula la relación laboral especial de las personas artistas que desarrollan su actividad en las artes escénicas, audiovisuales y musicales, así como de las personas que realizan actividades técnicas o auxiliares necesarias para el desarrollo de dicha actividad.';
oldLaw.examCutoffDate = cutoff;
oldLaw.textEffectiveFrom = '2022-03-31';
await save('data/laws/laws-manifest.json', manifest);
const lawScopes = await json('data/law-scopes.json');
lawScopes.laws['rd-1435-1985'].anchorIds = [...Array.from({ length: 12 }, (_, i) => `rd-1435-1985-a${i + 1}`), 'rd-1435-1985-da', 'rd-1435-1985-df'];
lawScopes.laws['rd-1435-1985'].note = scope.laws['rd-1435-1985'].study;
lawScopes.laws['rd-607-2026'].label = 'NO ENTRA · primer ejercicio';
lawScopes.laws['rd-607-2026'].note = exclusion;
lawScopes.laws['rd-607-2026'].scopeStatus = 'excluded-by-tribunal-cutoff';
await save('data/law-scopes.json', lawScopes);
const rules = await json('data/editorial-rules.json');
rules.examCutoff = { date: cutoff, appliesTo: 'primer-ejercicio', source: 'Nota informativa del tribunal de 3 de diciembre de 2026', policy: 'Normativa publicada y en vigor al cierre de solicitudes; se excluyen las modificaciones de entrada en vigor posterior.' };
const rule = rules.rules.find(r => r.id === 'estatuto-artista-transicion-2026-2027');
rule.title = 'Primer ejercicio: RD 1435/1985 con la reforma de 2022';
rule.summary = exclusion;
rule.questionPolicy = 'No activar preguntas basadas en el RD 607/2026 para el primer ejercicio, ni siquiera sobre su fecha de entrada en vigor. Usar el RD 1435/1985 en su redacción de 2022, vigente el 6 de agosto de 2026.';
rule.periods[0].label = 'Régimen aplicable al primer ejercicio: vigente el 6 de agosto de 2026';
rule.periods[1].label = 'NO ENTRA en el primer ejercicio';
await save('data/editorial-rules.json', rules);
const simple = await json('data/laws/simple-explanations.json');
simple['rd-607-2026'] = exclusion;
simple['rd-1435-1985'] = 'SÍ ENTRA: regula la relación laboral especial artística y determinados trabajos técnicos o auxiliares. Se estudia la redacción de 2022, vigente el 6 de agosto de 2026; no la reforma futura.';
await save('data/laws/simple-explanations.json', simple);
const editorial = await json('data/laws/study-editorial.json');
Object.assign(editorial.laws['rd-607-2026'], { bridge: exclusion, focus: ['No memorices esta reforma para el primer ejercicio.', 'Abre el RD 1435/1985: esa es la norma aplicable al corte del tribunal.'], keys: ['RD 607/2026: fuera del primer ejercicio.', 'La publicación anterior al corte no basta si la entrada en vigor es posterior.'], review: [], traps: ['Estudiar una reforma futura como contenido evaluable del primer ejercicio.'] });
Object.assign(editorial.laws['rd-1435-1985'], {
  bridge: 'Una compañía que contrata a una intérprete está celebrando una relación laboral especial, no comprando sin más un servicio mercantil. Este es el régimen vigente al corte del tribunal: 6 de agosto de 2026. Incorpora la reforma de 2022; el RD 607/2026 queda fuera del primer ejercicio.',
  focus: ['Artículo 1: quién está incluido y cuándo el personal técnico o auxiliar queda fuera por realizar tareas estructurales o permanentes.', 'Artículo 3: contrato e información por escrito, cualquiera que sea su duración. Artículo 5: duración y justificación de la temporalidad.', 'Artículos 4 y 6 a 10: prueba, derechos, retribución, jornada, descansos y extinción. Lee también la disposición adicional: no todas las reglas artísticas se aplican al personal técnico.', 'Artículos 11 y 12: jurisdicción social y aplicación supletoria del Estatuto de los Trabajadores.'],
  keys: ['Contrato escrito cualquiera que sea su modalidad y duración.', 'Puede ser indefinido o temporal; la temporalidad necesita una causa concreta vinculada a la duración prevista.', 'En la jornada artística se incluyen ensayos y grabaciones; no son obligatorios los ensayos gratuitos.', 'Al finalizar el contrato artístico: indemnización de 12 días por año, o la superior pactada; si supera 18 meses con prórrogas, mínimo 20 días por año.', 'La disposición adicional exceptúa para personal técnico y auxiliar los artículos 2, 6, 7, 8, 9 y 10.4.'],
  traps: ['Confundir el artículo 3 (forma) con el 5 (duración).', 'Creer que todo empleo de una institución cultural pertenece a esta relación especial.', 'Aplicar automáticamente al personal técnico todas las reglas previstas para artistas.', 'Volver al texto original de 1985 o aplicar el RD 607/2026: se estudia el régimen reformado en 2022.'],
  review: ['¿Qué exige por escrito el artículo 3?', '¿Qué debe especificar el contrato para justificar la temporalidad?', '¿Qué ocurre con la indemnización cuando el contrato supera 18 meses?', '¿Qué artículos exceptúa la disposición adicional para técnicos y auxiliares?']
});
let editorialText = execFileSync('git', ['show', 'HEAD:data/laws/study-editorial.json'], { encoding: 'utf8' });
for (const id of ['rd-607-2026', 'rd-1435-1985']) editorialText = replaceObject(editorialText, id, editorial.laws[id]);
await writeFile('data/laws/study-editorial.json', editorialText);
const guide = await json('data/orientation-guide.json');
guide.sections?.find(s => s.id === 'vigencia')?.paragraphs?.splice(2, 1, 'Para el primer ejercicio se aplica la normativa publicada y en vigor el 6 de agosto de 2026, según la nota del tribunal de 3 de diciembre. En el régimen artístico se estudia el RD 1435/1985 reformado en 2022. El RD 607/2026 NO ENTRA en esta prueba y no es una lectura obligatoria.');
await save('data/orientation-guide.json', guide);
// La estructura del documento puede evolucionar; solo se sustituye la advertencia exacta existente.
await writeFile('data/convocation-scope.json', execFileSync('git', ['show', 'HEAD:data/convocation-scope.json'], { encoding: 'utf8' }).replace('RD 607/2026 como régimen principal si no está vigente/aplicable', 'RD 607/2026: NO ENTRA en el primer ejercicio por el corte del 6 de agosto de 2026'));
const path = 'data/laws/rd-607-2026-artistas.html';
const html = await readFile(path, 'utf8');
await writeFile(path, html.replace(/<header>[\s\S]*?<\/header>/, `<header><h1>RD 607/2026 · NO ENTRA en el primer ejercicio</h1><aside class="extera-caution"><strong>NO ENTRA · corte normativo del 6 de agosto de 2026.</strong><p>${exclusion}</p><p>Se conserva este archivo únicamente para no romper enlaces ni anclas. No es lectura obligatoria ni contenido evaluable de esta prueba.</p></aside><p><strong>Norma que debes estudiar:</strong> Real Decreto 1435/1985, con la reforma de 2022.</p></header>`));
const questions = await json('data/questions.json');
const retired = questions.find(q => q.id === 'm3-contract-016');
assert.ok(retired);
retired.active = false;
retired.editorialStatus = 'excluded-by-tribunal-cutoff';
retired.retirementReason = exclusion;
const edits = [
  ['m3-contract-011', '¿Qué supuesto queda comprendido en el ámbito del RD 1435/1985 vigente el 6 de agosto de 2026?', ['La actividad artística y las tareas técnicas o auxiliares no estructurales directamente vinculadas a ella.', 'Todo empleo de una institución cultural, incluidas las tareas administrativas estructurales de su plantilla permanente.', 'Solo la interpretación artística ante público presencial, excluidas las grabaciones y las producciones audiovisuales.', 'Únicamente la actividad artística de entidades privadas, excluidas las contrataciones realizadas por el sector público.'], 'El artículo 1 incluye la actividad artística y determinadas tareas técnicas o auxiliares directamente vinculadas e imprescindibles, siempre que estas no sean estructurales o permanentes. También contempla empleadores del sector público, grabaciones y difusión digital: no se limita a empresas privadas ni al público presencial.'],
  ['m3-contract-012', 'Según el artículo 3 del RD 1435/1985, ¿qué regla rige la forma del contrato artístico?', ['Debe constar por escrito cualquiera que sea su modalidad y duración.', 'Puede celebrarse verbalmente si su duración no supera una sola actuación.', 'Solo exige forma escrita cuando se concierta una relación de duración indefinida.', 'Exige forma escrita únicamente cuando la persona trabajadora lo solicita expresamente.'], 'El artículo 3 exige contrato escrito en todas las modalidades y duraciones. Además, deben comunicarse por escrito los elementos esenciales y condiciones que no figuren ya en él. La duración por actuaciones o temporadas se regula en el artículo 5, no es una excepción a la forma escrita.'],
  ['m3-contract-013', '¿Qué modalidades de duración admite el artículo 5 del RD 1435/1985?', ['Duración indefinida o determinada; la temporal exige justificar la necesidad concreta.', 'Duración exclusivamente temporal, aunque las necesidades de la empresa sean permanentes.', 'Duración exclusivamente indefinida, salvo autorización previa de la autoridad laboral.', 'Duración temporal por decisión empresarial, sin identificar circunstancias concretas del proyecto.'], 'El artículo 5 admite duración indefinida o determinada. La temporal solo puede cubrir necesidades temporales y exige precisar causa habilitante, circunstancias y conexión con la duración prevista. No basta con denominar artístico al trabajo ni con la mera voluntad empresarial.'],
  ['m3-contract-014', '¿Qué orden jurisdiccional conoce los conflictos derivados del contrato laboral artístico regulado en el RD 1435/1985?', ['El social, por tratarse de conflictos derivados del contrato de trabajo.', 'El contencioso-administrativo, siempre que el espectáculo reciba una subvención pública.', 'El civil, porque la prestación tiene un contenido artístico o creativo.', 'El mercantil, porque la actividad se desarrolla dentro de una producción cultural.'], 'El artículo 11 atribuye estos conflictos a jueces y tribunales del orden social. El carácter creativo de la prestación no convierte el contrato de trabajo en un negocio civil o mercantil, y recibir financiación pública no altera por sí solo esa competencia.'],
  ['m3-contract-015', 'Si el RD 1435/1985 no regula una cuestión de la relación laboral artística, ¿qué regla de supletoriedad establece el artículo 12?', ['Se aplica el Estatuto de los Trabajadores y la normativa laboral compatible.', 'Se aplica exclusivamente el Código Civil por el carácter creativo del trabajo.', 'Se aplica únicamente la LCSP por la finalidad pública de la actividad cultural.', 'Se aplican solo los usos profesionales, incluso cuando contradigan las normas laborales.'], 'El artículo 12 remite al Estatuto de los Trabajadores y a las demás normas laborales generales cuando sean compatibles con la naturaleza especial de la relación. Especial no significa ajena al Derecho laboral. La contratación pública de servicios es una cuestión distinta de este contrato de trabajo.'],
  ['m3-corpus-039', 'Una productora contrata personal auxiliar para la ejecución de una producción concreta. Según el artículo 1 del RD 1435/1985, ¿qué condición delimita su inclusión en la relación especial?', ['Prestar servicios directamente vinculados e imprescindibles, sin desarrollar una actividad estructural o permanente.', 'Estar adscrito a una entidad cultural, aunque realice tareas administrativas permanentes sin vinculación artística.', 'Disponer de un título artístico superior, aunque no participe directamente en la actividad contratada.', 'Trabajar siempre ante público presencial, sin intervenir en grabaciones ni en producciones audiovisuales.'], 'La inclusión del personal técnico y auxiliar exige vinculación directa con la actividad artística y servicios imprescindibles para ejecutarla, sin tratarse de actividades estructurales o permanentes de la empresa, aunque sean cíclicas. No basta con pertenecer al sector cultural ni se exige actuar ante público presencial.'],
  ['m3-corpus-040', 'Se contrata a una intérprete para una única actuación. ¿Qué exige el artículo 3 del RD 1435/1985?', ['Permite un acuerdo verbal porque la contratación comprende una sola actuación.', 'Exige contrato escrito aunque la prestación se limite a una actuación.', 'Exige escritura notarial porque el contrato tiene una duración muy breve.', 'Permite sustituir el contrato por la factura emitida tras la actuación.'], 'Una sola actuación no dispensa de forma escrita: el artículo 3 la exige cualquiera que sea la modalidad y duración. Una factura no sustituye al contrato de trabajo ni convierte automáticamente la relación laboral en mercantil. No se requiere escritura notarial.'],
  ['m3-corpus-041', 'Al formalizar un contrato artístico temporal, ¿cómo debe justificarse la temporalidad según el artículo 5 del RD 1435/1985?', ['Indicando un plazo genérico que la empresa pueda variar sin causa concreta.', 'Invocando la pertenencia al sector cultural, sin describir la necesidad temporal.', 'Precisando causa, circunstancias y conexión de estas con la duración prevista.', 'Identificando solo la fecha de estreno, sin explicar la necesidad de contratación.'], 'La ley exige concretar la causa habilitante, las circunstancias que justifican la temporalidad y su conexión con la duración prevista. Una fecha o la etiqueta de producción cultural no bastan. El incumplimiento del artículo 5 puede determinar la adquisición de la condición de fija.']
];
for (const [id, prompt, options, explanation] of edits) {
  const q = questions.find(q => q.id === id); assert.ok(q, id);
  q.prompt = `${prompt} (Redacción aplicable al primer ejercicio.)`;
  q.options.forEach((o, i) => { o.text = options[i]; });
  q.explanation = explanation;
  q.examCutoffDate = cutoff;
  q.source.url = oldLaw.officialUrl + '#' + q.source.anchorId.replace('rd-1435-1985-', '');
}
const official = questions.find(q => q.id === 'm1-cultura-produccion-2023-51-B');
official.options.find(o => o.id === 'D').text = 'Estatuto de los Trabajadores, sin regulación especial propia.';
official.explanation = 'La norma específica es el RD 1435/1985, con la reforma de 2022 ya en vigor al corte del 6 de agosto de 2026. El Estatuto de los Trabajadores actúa supletoriamente en lo compatible; no sustituye la regulación de esta relación laboral especial. La pregunta oficial original se conserva sin alterar y esta es su variante editorial de cuatro opciones.';
official.examCutoffDate = cutoff;
official.source.url = oldLaw.officialUrl + '#a1';
const replacementId = 'm3-artistas-corte-20260806-001';
if (!questions.some(q => q.id === replacementId)) questions.push({
  id: replacementId, topicId: retired.topicId,
  prompt: 'Un técnico no estructural queda incluido en la relación laboral especial artística. ¿Se le aplica automáticamente la regla del artículo 8 del RD 1435/1985 sobre jornada artística y ensayos?',
  options: [
    { id: 'a', text: 'Sí; la inclusión en el artículo 1 extiende sin excepciones todas las reglas artísticas.' },
    { id: 'b', text: 'Sí; únicamente están exceptuadas para técnicos las reglas relativas a duración del contrato.' },
    { id: 'c', text: 'No; la disposición adicional exceptúa el artículo 8 para el personal técnico y auxiliar.' },
    { id: 'd', text: 'No; el personal técnico queda excluido por completo de esta relación laboral especial.' }
  ], correctOptionId: 'c', active: true, optionCount: 4,
  explanation: 'La disposición adicional única extiende el régimen al personal técnico y auxiliar del artículo 1, pero exceptúa los artículos 2, 6, 7, 8, 9 y 10.4, exclusivos de artistas. Por eso la inclusión en la relación especial no implica aplicarles automáticamente todas sus reglas. Esto no significa que queden sin normas de jornada: hay que atender a su marco laboral y convencional aplicable.',
  temporalContext: 'vigente-hasta-2027-05-24', examCutoffDate: cutoff,
  source: { lawId: 'rd-1435-1985', anchorId: 'rd-1435-1985-da', reference: 'Real Decreto 1435/1985, disposición adicional única, redacción de 2022', url: oldLaw.officialUrl + '#da' },
  origin: { type: 'editorial', historical: false }, editorialStatus: 'reviewed-tribunal-cutoff'
});
await save('data/questions.json', questions);
await save('data/imports/artistas-cutoff-review-20261204.json', { date: '2026-12-04', examCutoffDate: cutoff, tribunalNoteDate: '2026-12-03', excludedLawId: 'rd-607-2026', applicableLawId: 'rd-1435-1985', retiredQuestionIds: [retired.id], revisedQuestionIds: [...edits.map(e => e[0]), official.id], addedQuestionIds: [replacementId], progressPolicy: 'Sin borrar IDs, anclas, lecturas ni aprobados. El material excluido deja de ser requisito de lectura, sin mutar el progreso guardado.' });
console.log(JSON.stringify({ ok: true, revised: edits.length + 1, retired: 1, added: 1 }));
