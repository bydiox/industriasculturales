import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export async function buildOfflineManifest() {
  const files = new Set(['index.html']);
  async function walk(dir) {
    for (const entry of await readdir(path.join(root, dir), { withFileTypes: true })) {
      const name = `${dir}/${entry.name}`;
      if (entry.isDirectory()) await walk(name);
      else if (/\.(js|css|json|html|md|svg|png|jpe?g|webp|woff2?)$/i.test(name)) files.add(name);
    }
  }
  for (const dir of ['src', 'styles', 'assets', 'docs', 'data/laws', 'data/sources']) await walk(dir);
  // El arranque usa estos JSON; no descargamos auditorías ni PDFs históricos.
  const loader = await readFile(path.join(root, 'src/questions.js'), 'utf8');
  for (const match of loader.matchAll(/fetch\('([^']+\.json)'\)/g)) files.add(match[1]);
  const entries = [];
  for (const name of [...files].sort()) {
    let bytes = await readFile(path.join(root, name));
    const text = /\.(js|css|json|html|md|svg)$/i.test(name);
    // Git transforma CRLF en LF al publicar desde Windows. La integridad del
    // texto no debe depender del sistema operativo del checkout.
    if (text) bytes = Buffer.from(bytes.toString('utf8').replace(/\r\n?/g, '\n'));
    entries.push({ path: name, bytes: bytes.length, sha256: digest(bytes), ...(text ? { text: true } : {}) });
  }
  const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  // El worker también forma parte de la revisión, sin introducir un ciclo.
  const worker = (await readFile(path.join(root, 'sw.js'), 'utf8')).replace(/\r\n?/g, '\n');
  const revision = `${version}-${digest(JSON.stringify(entries) + digest(worker)).slice(0, 16)}`;
  const manifest = { version, revision, bytes: entries.reduce((sum, entry) => sum + entry.bytes, 0), files: entries };
  const output = '/* Generado por npm run offline:build. No editar a mano. */\nself.M3_OFFLINE_MANIFEST = ' + JSON.stringify(manifest) + ';\n';
  const target = path.join(root, 'offline-manifest.js');
  if (process.argv.includes('--check')) {
    if (await readFile(target, 'utf8').catch(() => '') !== output) throw new Error('Manifiesto offline desactualizado. Ejecuta npm run offline:build.');
  } else await writeFile(target, output);
  console.log(JSON.stringify({ ok: true, version, revision, files: entries.length, bytes: manifest.bytes }));
  return manifest;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildOfflineManifest();
