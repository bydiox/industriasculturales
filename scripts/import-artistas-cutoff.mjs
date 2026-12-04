// Importación reproducible: solo la redacción de 2022, no el consolidado futuro.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const url = 'https://www.boe.es/buscar/act.php?id=BOE-A-1985-17303&p=20220323&tn=1';
const response = await fetch(url);
assert.ok(response.ok, `BOE: ${response.status}`);
const source = await response.text();
assert.ok(source.includes('20220323'), 'La descarga debe identificar la redacción de 2022');
const sections = [];
for (const key of [...Array.from({ length: 12 }, (_, i) => `a${i + 1}`), 'da', 'df']) {
  const start = source.search(new RegExp(`<div[^>]*id="${key}"`));
  assert.ok(start >= 0, `Falta bloque ${key}`);
  const end = source.indexOf('<div class="bloque"', start + 5);
  const block = source.slice(start, end >= 0 ? end : undefined);
  const paragraphs = [...block.matchAll(/<(?:p|h[1-6]) class="(articulo|parrafo(?:_\d+)?)"[^>]*>([\s\S]*?)<\/(?:p|h[1-6])>/g)]
    .map(([, cls, body]) => `<${cls === 'articulo' ? 'h2' : 'p'}>${body.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, '$1')}</${cls === 'articulo' ? 'h2' : 'p'}>`);
  assert.ok(paragraphs.length >= 2, `Articulado vacío: ${key}: ${block.slice(0, 1800)}`);
  sections.push(`<section id="rd-1435-1985-${key}" data-anchor-id="rd-1435-1985-${key}">\n${paragraphs.join('\n')}\n</section>`);
}
const old = await readFile('data/laws/rd-1435-1985-artistas.html', 'utf8');
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>RD 1435/1985 — régimen aplicable al primer ejercicio</title><meta name="law-id" content="rd-1435-1985"><meta name="official-url" content="${url.replaceAll('&', '&amp;')}"><meta name="version-date" content="20220323"><meta name="exam-cutoff-date" content="2026-08-06"></head><body><main data-law-id="rd-1435-1985">
<header><h1>Relación laboral especial de las personas artistas</h1><p><strong>Texto legal para el primer ejercicio:</strong> Real Decreto 1435/1985, con las modificaciones del Real Decreto-ley 5/2022, publicadas el 23 de marzo y en vigor desde el 31 de marzo de 2022.</p><aside class="extera-caution"><strong>SÍ ENTRA · normativa vigente el 6 de agosto de 2026.</strong> La nota del tribunal de 3 de diciembre de 2026 fija esa fecha de corte. Estudia este régimen, no el RD 607/2026, que queda fuera del primer ejercicio. No hay que volver al texto original de 1985: la reforma de 2022 ya estaba en vigor.</aside><p>Articulado y disposiciones reproducidos de la redacción del BOE de 23 de marzo de 2022. Se conservan las anclas de la app. El preámbulo no se reproduce.</p></header>
${sections.join('\n')}
</main></body></html>\n`;
for (const [, id] of old.matchAll(/\sid="([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `Ancla perdida: ${id}`);
assert.ok(html.includes('cualquiera que sea su modalidad y duración'));
assert.ok(html.includes('no les resulta de aplicación los artículos 2, 6, 7, 8, 9 y 10'));
await writeFile('data/laws/rd-1435-1985-artistas.html', html);
console.log(JSON.stringify({ ok: true, source: url, sections: sections.length, bytes: Buffer.byteLength(html) }));
