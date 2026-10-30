// Compartido por el descargador y sus pruebas. Los fallos no invalidan la
// descarga anterior; los recursos buenos se reutilizan al reintentar.
export const packCacheName = manifest => `m3-offline-${manifest.revision}`;
const stateCacheName = 'm3-download-state-v1';
export async function activatePack(manifest, caches, base) {
  // Un puntero separado publica la copia completa de una sola vez. Una nueva
  // versión del worker puede activarse al cerrar pestañas: seguirá usando esta
  // copia anterior hasta que la siguiente descarga esté íntegra.
  const cache = await caches.open(stateCacheName);
  await cache.put(new URL('__m3_offline_active__', base).href, new Response(JSON.stringify({ manifest }), { headers: { 'Content-Type': 'application/json' } }));
}
export async function activePack(caches, base) {
  const cache = await caches.open(stateCacheName);
  const response = await cache.match(new URL('__m3_offline_active__', base).href);
  const saved = await response?.json().catch(() => null);
  return saved?.manifest?.revision ? saved.manifest : null;
}
export async function validResource(response, entry) {
  if (!response?.ok) return false;
  const raw = await response.clone().arrayBuffer();
  const bytes = entry.text ? new TextEncoder().encode(new TextDecoder('utf-8', { ignoreBOM: true }).decode(raw).replace(/\r\n?/g, '\n')) : raw;
  if (bytes.byteLength !== entry.bytes) return false;
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('') === entry.sha256;
}
export async function preparePack(manifest, { caches, fetch: get, base, report = () => {}, signal } = {}) {
  const cache = await caches.open(packCacheName(manifest));
  let completed = 0;
  const failures = [];
  const queue = manifest.files.slice();
  const worker = async () => {
    while (queue.length && !signal?.aborted) {
      const entry = queue.shift();
      const url = new URL(entry.path, base).href;
      try {
        const saved = await cache.match(url);
        if (!await validResource(saved, entry)) {
          const response = await get(url, { cache: 'no-store', signal });
          if (!await validResource(response, entry)) throw new Error('Recurso incompleto o de otra versión');
          await cache.put(url, response);
        }
        completed += 1;
      } catch (error) { failures.push({ path: entry.path, message: error.message }); }
      report({ completed, total: manifest.files.length, failures: failures.length });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return { ready: completed === manifest.files.length && !failures.length, completed, total: manifest.files.length, failures };
}
export async function inspectPack(manifest, caches, base, verify = false) {
  const cache = await caches.open(packCacheName(manifest));
  let completed = 0;
  for (const entry of manifest.files) {
    const response = await cache.match(new URL(entry.path, base).href);
    if (response && (!verify || await validResource(response, entry))) completed += 1;
  }
  return { ready: completed === manifest.files.length, completed, total: manifest.files.length };
}
