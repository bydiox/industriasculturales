const SUPABASE_URL = 'https://wqrmwhiyzcvioqobsqem.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_NTGn-7e-LRlPHHmVtXKNuw_Dc1NVHCS';

export const allowedEmail = 'mariahernandezvega@gmail.com';
const OFFLINE_IDENTITY_KEY = 'm3_offline_identity_v1';
async function withTimeout(promise, milliseconds, message) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds); })]);
  } finally { clearTimeout(timer); }
}

// Identificación para abrir material YA descargado; no es un token ni concede
// acceso a la API. Solo se guarda tras comprobar la usuaria con Auth online.
export function offlineUser() {
  try {
    const user = JSON.parse(localStorage.getItem(OFFLINE_IDENTITY_KEY) || 'null');
    return user?.id && user.email === allowedEmail ? user : null;
  } catch { return null; }
}

export async function rememberOfflineUser() {
  if (!supabase || navigator.onLine === false) return;
  const { data, error } = await withTimeout(supabase.auth.getUser(), 8000, 'No se pudo confirmar el acceso. Reintenta con conexión.');
  if (error) throw error;
  if (data.user?.email !== allowedEmail) throw new Error('Usuaria no autorizada.');
  localStorage.setItem(OFFLINE_IDENTITY_KEY, JSON.stringify({ id: data.user.id, email: data.user.email }));
}
export const supabase = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
}) || null;

export async function getInitialSession() {
  const saved = offlineUser();
  if (navigator.onLine === false && saved) return { session: { user: saved }, error: null, offline: true };
  if (!supabase) return { session: null, error: new Error('No se cargó el cliente de Supabase.') };
  try {
    const { data, error } = await withTimeout(supabase.auth.getSession(), 6000, 'La conexión no responde.');
    // Con una sesión existente se puede seguir leyendo localmente; la nube
    // requiere siempre su token real y mantiene sus políticas de acceso.
    return { session: data?.session || (saved ? { user: saved } : null), error, offline: !data?.session };
  } catch (error) { return { session: saved ? { user: saved } : null, error, offline: true }; }
}

export function onAuthStateChange(callback) {
  if (!supabase) return { data: { subscription: { unsubscribe() {} } } };
  return supabase.auth.onAuthStateChange(callback);
}

export async function sendMagicLink(email) {
  if (!supabase) throw new Error('No se cargó el cliente de Supabase.');
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin }
  });
  if (error) throw error;
}

export async function signOut() {
  localStorage.removeItem(OFFLINE_IDENTITY_KEY);
  if (supabase) await supabase.auth.signOut({ scope: 'local' });
}

export async function loadCloudProgress(userId) {
  if (!supabase) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const { data, error } = await supabase
      .from('m3_progress')
      .select('progress')
      .eq('user_id', userId)
      .abortSignal(controller.signal)
      .maybeSingle();
    if (error) throw error;
    return data?.progress || null;
  } finally { clearTimeout(timer); }
}

export async function saveCloudProgress(userId, progress) {
  if (!supabase) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const { error } = await supabase.from('m3_progress').upsert({
      user_id: userId,
      progress,
      updated_at: new Date().toISOString()
    }).abortSignal(controller.signal);
    if (error) throw error;
  } finally { clearTimeout(timer); }
}
