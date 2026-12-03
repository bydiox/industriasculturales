// Revisión de toda la estructura del TRLPI: prioridades, no exclusiones oficiales.
import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const save = (p, value) => writeFile(new URL(p, root), JSON.stringify(value, null, 2) + '\n');
const html = await readFile(new URL('data/laws/rdleg-1-1996.html', root), 'utf8');
const articles = [...html.matchAll(/<article\b[^>]*id="([^"]+)"[\s\S]*?<\/article>/g)].map(m => {
  const title = m[0].match(/<p class="articulo">([\s\S]*?)<\/p>/)?.[1]?.replace(/<[^>]*>/g, '');
  return { anchorId: m[1], title, number: title?.match(/^Artículo (\d+(?: bis| ter)?)/)?.[1] };
}).filter(a => a.title);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const definitions = [
  ['bases', '1. Obras, autoría, derechos, duración y límites', [...range(1, 41), '31 bis', '31 ter', '37 bis', '40 bis', '40 ter'], 'Primera vuelta: conceptos y ejemplos; distingue reglas generales, límites y excepciones. En participación y copia privada comprende la figura antes del detalle de cálculo.'],
  ['contratos', '2. Cesión, edición y representación escénica', [...range(42, 85), '48 bis'], 'Primera vuelta: cesión y sus límites, autor asalariado, contrato de edición y contrato de representación. Segunda vuelta: obligaciones, resolución y detalles de cada contrato.'],
  ['audiovisual', '3. Obras audiovisuales', range(86, 94), 'Autoría y presunciones de cesión al productor; modalidades de remuneración. No confundir obra audiovisual y mera grabación.'],
  ['prestaciones', '4. Intérpretes, productores, fotografías y otras prestaciones', [...range(105, 132), '110 bis', '129 bis'], 'Primera vuelta: sujetos, autorizaciones y tabla de plazos. Segunda vuelta: remuneraciones, representación colectiva, radiodifusión y ediciones.'],
  ['gestion', '5. Entidades de gestión: constitución, gobierno y licencias', range(147, 169), 'Estudia también autorización, operadores independientes, órganos, supervisión y obligaciones del usuario; no solo el contrato de gestión.'],
  ['gestion-digital', '6. Gestión en línea, recaudación y transparencia', range(170, 189), 'Profundización relacionada expresamente con entidades de gestión: autorizaciones multiterritoriales, reparto, información y control. Prioriza funciones y plazos destacados por la guía; no confundirlos con las reglas generales de autoría.'],
  ['defensa', '7. Registro, defensa y Comisión de Propiedad Intelectual', [...range(138, 146), ...range(190, 198)], 'Primera vuelta: registro no constitutivo, acciones, indemnización y dos Secciones de la Comisión. Profundización: procedimiento, infracciones, sanciones y medidas tecnológicas.']
];
const scopes = await read('data/law-scopes.json');
const scope = scopes.laws['rdleg-1-1996'];
const originalAnchors = scope.anchorIds.slice();
const claimed = new Set();
scope.readingGroups = definitions.map(([id, title, numbers, note]) => {
  const chosen = articles.filter(a => numbers.includes(a.number));
  for (const a of chosen) {
    if (claimed.has(a.anchorId)) throw Error(`Artículo en dos grupos: ${a.anchorId}`);
    claimed.add(a.anchorId);
  }
  return { id: `rdleg-1-1996-ruta-${id}`, title, note, anchorIds: chosen.map(a => a.anchorId) };
});
const transition = articles.filter(a => ['rdleg-1-1996-dtcuarta', 'rdleg-1-1996-dtdecimonovena', 'rdleg-1-1996-dtvigesimaprimera'].includes(a.anchorId));
scope.readingGroups.push({ id: 'rdleg-1-1996-ruta-transitorias', title: '8. Reglas transitorias que afectan a los plazos', note: 'Contrasta las fechas de la obra, del fallecimiento o de la grabación. Una regla general no elimina el régimen transitorio.', anchorIds: transition.map(a => a.anchorId) });
transition.forEach(a => claimed.add(a.anchorId));
scope.anchorIds = [...new Set([...originalAnchors, ...claimed])];
scope.label = 'Lectura ampliada por bloques';
scope.note = 'Revisión amplia de las materias culturales del TRLPI, con primera vuelta y profundización: autoría, límites, contratos, audiovisual, prestaciones, gestión y defensa. Los artículos se conservan aunque no haya preguntas. Programas de ordenador, bases de datos y ámbito internacional tienen orientación en la guía y texto íntegro en Ver norma completa; no se consideran oficialmente excluidos.';
await save('data/law-scopes.json', scopes);
const audit = {
  reviewedAt: '2026-12-03', lawId: 'rdleg-1-1996', officialUrl: 'https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930',
  rule: 'Prioridad editorial por relación con gestión cultural; no delimita ni excluye materias del temario oficial.',
  articleReview: articles.map(a => ({ ...a, level: claimed.has(a.anchorId) ? 'lectura-ampliada' : 'consulta-en-norma-completa', reason: claimed.has(a.anchorId) ? 'Incluido en ruta temática y explicado por bloques.' : a.number && +a.number >= 95 && +a.number <= 104 ? 'Régimen específico de software: reconocimiento y titularidad explicados; detalle técnico para consulta.' : a.number && +a.number >= 133 && +a.number <= 137 ? 'Bases de datos y derecho sui generis: distinción y duración explicadas; articulado específico para consulta.' : a.number && +a.number >= 199 ? 'Ámbito internacional y beneficiarios: identificarlo y comprobarlo en casos internacionales.' : 'Disposición de contexto, aplicación temporal o desarrollo: consultar si la fecha o el caso lo requieren.' }))
};
await save('data/imports/pi-scope-review-2026-12-03.json', audit);
console.log(JSON.stringify({ previous: originalAnchors.length, now: scope.anchorIds.length, articlesReviewed: articles.length, groups: scope.readingGroups.length }));
