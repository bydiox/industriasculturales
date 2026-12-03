import { inspectPack, preparePack, packCacheName, activatePack, activePack } from './offline-pack.js';

export function initOffline({ progressStore, beforeUpdate = () => {}, authorized = () => false, canReopen = () => false, prepareAccess = async () => {} } = {}) {
  const panel = document.getElementById('offline-panel');
  const label = document.getElementById('offline-status');
  const detail = document.getElementById('offline-detail');
  const button = document.getElementById('offline-download');
  const meter = document.getElementById('offline-progress');
  const sync = document.getElementById('offline-sync');
  const toggle = document.getElementById('offline-toggle');
  const details = document.getElementById('offline-details');
  const check = document.getElementById('offline-check');
  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(expanded));
    details.hidden = !expanded;
  });
  document.getElementById('offline-dismiss').addEventListener('click', () => {
    // Solo esta página: al recargar reaparece, sin tocar descarga ni progreso.
    panel.hidden = true;
  });
  let registration, manifest, worker, busy = false, ready = false, persistent = false, initialized = false;
  const supported = 'serviceWorker' in navigator && 'caches' in window && !!window.crypto?.subtle;
  const updateSync = () => {
    sync.textContent = progressStore.isPending()
      ? 'Progreso guardado en este móvil · pendiente de sincronizar'
      : 'Progreso guardado en este móvil';
  };
  const message = (text, description, action) => {
    label.textContent = text;
    detail.textContent = description;
    if (action) button.textContent = action;
    panel.dataset.ready = String(ready);
    updateSync();
  };
  function ask(target) {
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(() => { channel.port1.close(); reject(new Error('El modo offline no responde. Vuelve a intentarlo.')); }, 8000);
      channel.port1.onmessage = event => { clearTimeout(timeout); channel.port1.close(); resolve(event.data); };
      target.postMessage({ type: 'MANIFEST' }, [channel.port2]);
    });
  }
  async function connect() {
    registration ||= await navigator.serviceWorker.getRegistration('./');
    if (!registration) registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    if (!registration.active && !registration.waiting) {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error('No ha terminado de prepararse el modo offline. Reintenta la descarga.')), 12000))
      ]);
    }
    worker = registration.waiting || registration.active;
    if (!worker) throw new Error('No se ha podido activar el modo offline. Reintenta con conexión.');
    manifest = await ask(worker);
    if (!manifest?.revision || !Array.isArray(manifest.files) || !manifest.files.length) throw new Error('No se ha recibido el catálogo offline.');
    return manifest;
  }
  async function inspect() {
    await connect();
    const state = await inspectPack(manifest, caches, registration.scope);
    const previous = await activePack(caches, registration.scope);
    const previousReady = previous && previous.revision !== manifest.revision
      && (await inspectPack(previous, caches, registration.scope)).ready;
    ready = state.ready;
    const size = `${(manifest.bytes / 1000000).toFixed(1).replace('.', ',')} MB`;
    const update = worker === registration.waiting || !!(previous && previous.revision !== manifest.revision);
    if (!state.ready && previousReady && canReopen()) {
      ready = true;
      message('Disponible sin conexión · actualización pendiente', `La copia anterior sigue disponible. Puedes estudiar o descargar la versión nueva con conexión (${size}).`, 'Actualizar descarga');
      return state;
    }
    if (ready && !canReopen()) {
      ready = false;
      message('Contenido descargado · acceso pendiente', 'Conéctate y pulsa Reintentar para confirmar tu acceso antes del viaje.', 'Reintentar descarga');
      return { ...state, ready: false };
    }
    message(ready && !update ? 'Disponible sin conexión' : update ? 'Hay una actualización disponible' : 'Prepara tu próxima sesión sin conexión',
      ready && !update
        ? `Historia, preguntas, explicaciones y lecturas descargadas (${size}). Los enlaces externos y los PDF originales requieren conexión.${persistent ? '' : ' El navegador podría liberar esta descarga si necesita espacio.'}`
        : `${state.completed}/${state.total} archivos preparados · ${size}. Puedes cerrar y reabrir la app sin red cuando termine.`,
      update ? 'Actualizar descarga' : ready ? 'Comprobar descarga' : state.completed ? 'Reintentar descarga' : 'Descargar para el viaje');
    return state;
  }
  async function download(manual = true) {
    if (busy || !authorized()) return;
    busy = true;
    check.hidden = true;
    button.disabled = true;
    meter.hidden = false;
    try {
      await connect();
      if (!canReopen()) await prepareAccess();
      if (!canReopen()) throw new Error('Necesitas confirmar tu acceso con conexión antes de preparar el viaje.');
      // Solo el gesto explícito puede solicitar persistencia; su denegación
      // no se trata como fallo ni impide estudiar.
      if (manual) persistent = await navigator.storage?.persist?.().catch(() => false) || false;
      else persistent = await navigator.storage?.persisted?.().catch(() => false) || false;
      const controller = new AbortController();
      const get = async (url, options) => {
        const single = new AbortController();
        const cancel = () => single.abort();
        controller.signal.addEventListener('abort', cancel, { once: true });
        const timer = setTimeout(cancel, 20000);
        try {
          const fresh = new URL(url);
          fresh.searchParams.set('m3-offline-download', manifest.revision);
          const response = await fetch(fresh.href, { ...options, signal: single.signal });
          const body = await response.arrayBuffer();
          return new Response(body, { status: response.status, headers: response.headers });
        }
        finally { clearTimeout(timer); controller.signal.removeEventListener('abort', cancel); }
      };
      const result = await preparePack(manifest, { caches, fetch: get, base: registration.scope, signal: controller.signal,
        report: state => {
          meter.max = state.total; meter.value = state.completed;
          message('Preparando el modo offline', `${state.completed}/${state.total} archivos. Puedes seguir usando M3 mientras se descargan.`, 'Descargando…');
        }
      });
      ready = result.ready;
      if (!ready) throw new Error(`Quedan ${result.total - result.completed} archivos por descargar${result.failures[0] ? ` (${result.failures[0].path})` : ''}. Lo ya descargado se conserva; vuelve a intentarlo con conexión.`);
      check.textContent = `Integridad verificada: ${result.completed}/${result.total} archivos · ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}.`;
      check.hidden = false;
      const previous = await activePack(caches, registration.scope);
      await activatePack(manifest, caches, registration.scope);
      if (worker === registration.waiting) {
        beforeUpdate();
        // Activación explícita en portada, nunca en mitad de un cuestionario.
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        worker.postMessage({ type: 'ACTIVATE' });
        message('Descarga actualizada', 'Abriendo la nueva versión. Tu progreso se mantiene.', 'Actualizando…');
      } else if (previous && previous.revision !== manifest.revision) {
        beforeUpdate();
        location.reload();
      } else {
        await inspect();
        // Conserva como máximo la versión anterior, sin tocar localStorage.
        const names = (await caches.keys()).filter(name => name.startsWith('m3-offline-') && name !== packCacheName(manifest));
        for (const name of names.slice(0, -1)) await caches.delete(name);
      }
    } catch (error) {
      if (registration) {
        const previous = await activePack(caches, registration.scope).catch(() => null);
        ready = !!previous && (await inspectPack(previous, caches, registration.scope)).ready;
      }
      message(ready ? 'La copia descargada se conserva' : 'Descarga pendiente', error.message, navigator.onLine ? 'Reintentar descarga' : 'Comprobar descarga');
    } finally { busy = false; button.disabled = false; meter.hidden = true; }
  }
  async function start() {
    updateSync();
    if (busy) return;
    if (!supported) {
      button.disabled = true;
      message('Offline no disponible en este navegador', 'Abre M3 en Safari o Chrome actualizado, fuera de la navegación privada.');
      return;
    }
    if (!authorized()) return;
    try {
      const state = await inspect();
      if (!initialized) {
        initialized = true;
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && registration.waiting && !busy) inspect().catch(() => {});
          });
        });
      }
      if (!state.ready && !ready && navigator.onLine && !navigator.connection?.saveData && worker !== registration.waiting) await download(false);
      if (navigator.onLine) registration.update().catch(() => {});
    } catch (error) { message('Descarga pendiente', error.message, 'Reintentar descarga'); }
  }
  button.addEventListener('click', () => download(true));
  window.addEventListener('online', () => { if (!busy) start(); });
  window.addEventListener('offline', () => { if (!busy && manifest) inspect().catch(() => {}); updateSync(); });
  window.addEventListener('m3-progress-saved', updateSync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) start(); });
  start();
  return { start, download };
}
