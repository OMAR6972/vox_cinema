// Accounts and syncing, through the Supabase project shared with Omar's other app.
// The key below is the publishable one: it is meant to be public. Row level security keeps each account's data its own.
(() => {
const URL_ = 'https://svulttkcjbkyfyyjmqgz.supabase.co', KEY = 'sb_publishable_sMNNmC0wNWNJZ2D0L68bXA_ptoUHRf6';
const HERE = location.origin + location.pathname;
const SYNCED = ['saved', 'off', 'seen', 'theme', 'accent', 'lang', 'polls'];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('showtimes.' + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { v === undefined ? localStorage.removeItem('showtimes.' + k) : localStorage.setItem('showtimes.' + k, JSON.stringify(v)); } catch { /* private mode */ } };
let timer = null, running = Promise.resolve();

async function call(path, {body, token, headers = {}, method} = {}) {
  const r = await fetch(URL_ + path, {method: method || (body ? 'POST' : 'GET'),
    headers: {apikey: KEY, 'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {}), ...headers},
    body: body ? JSON.stringify(body) : undefined});
  const text = await r.text(), json = text ? JSON.parse(text) : null;
  if (!r.ok) throw Object.assign(new Error(json?.msg || json?.error_description || json?.message || r.status), {status: r.status});
  return json;
}
const keep = s => write('session', {access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000, id: s.user.id, email: s.user.email});

async function token() {
  let s = read('session');
  if (!s) return null;
  if (Date.now() > s.until - 60000) {
    try { keep(await call('/auth/v1/token?grant_type=refresh_token', {body: {refresh_token: s.refresh}})); }
    catch (e) { if (e.status >= 400 && e.status < 500) write('session'); throw e; }   // offline keeps the session
    s = read('session');
  }
  return s.access;
}

// Notifications: each device registers itself, and the cinema-notify function does the sending.
const NOTIFY = '/functions/v1/cinema-notify';
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const device = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
const save = (sub, t) => call('/rest/v1/cinema_push', {token: t, headers: {Prefer: 'resolution=merge-duplicates'},
  body: {endpoint: sub.endpoint, user_id: read('session').id, sub: sub.toJSON(), lang: read('lang') === 'ar' ? 'ar' : 'en'}});

async function pushOn() {
  if (await Notification.requestPermission() !== 'granted') return 'blocked';   // must be the first thing after the tap
  await navigator.serviceWorker.register('sw.js');
  const ready = await navigator.serviceWorker.ready, {key} = await call(NOTIFY);
  const subscribe = () => ready.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: bytes(key)});
  await sync();
  const t = await token();
  let sub = await subscribe();
  try { await save(sub, t); }
  catch { await sub.unsubscribe(); sub = await subscribe(); await save(sub, t); }   // it belonged to another account
  write('push', sub.endpoint);
  call(NOTIFY, {token: t, body: {hello: true}}).catch(e => console.warn('hello', e.message));
  call(NOTIFY, {body: {}}).catch(() => {});   // remembers today's times, so only later ones are news
  return 'on';
}

async function pushOff() {
  const sub = await device().catch(() => null), endpoint = read('push');
  write('push');
  if (endpoint && read('session')) await call('/rest/v1/cinema_push?endpoint=eq.' + encodeURIComponent(endpoint), {token: await token(), method: 'DELETE'});
  await sub?.unsubscribe();
}

const union = (a = [], b = []) => [...new Set([...a, ...b])];
// First sign-in on a device: keep what both sides had. The account's look wins.
function merge(mine, theirs) {
  const seen = {...theirs.seen};
  for (const [k, v] of Object.entries(mine.seen || {})) seen[k] = union(seen[k], v);
  return {...mine, ...theirs, saved: union(theirs.saved, mine.saved), polls: union(theirs.polls, mine.polls), off: union(theirs.off, mine.off), seen};
}
const snapshot = () => Object.fromEntries(SYNCED.map(k => [k, read(k)]).filter(([, v]) => v !== null && v !== undefined));

async function syncNow() {
  const t = await token();
  if (!t) return;
  const id = read('session').id, owner = read('owner');
  const rows = await call('/rest/v1/cinema_state?select=data&user_id=eq.' + id, {token: t});
  const theirs = rows[0]?.data;
  let data;
  if (!theirs) data = owner && owner !== id ? {} : snapshot();           // a new account never takes another person's films
  else if (!owner) data = merge(snapshot(), theirs);
  else if (owner === id && read('dirty', false)) data = snapshot();       // changes made here that never got sent
  else data = theirs;
  const changed = JSON.stringify(data) !== JSON.stringify(snapshot());
  if (changed) for (const k of SYNCED) write(k, data[k]);
  write('owner', id);
  if (!theirs || JSON.stringify(data) !== JSON.stringify(theirs)) {
    await call('/rest/v1/cinema_state', {token: t, headers: {Prefer: 'resolution=merge-duplicates'}, body: {user_id: id, data, updated_at: new Date().toISOString()}});
  }
  write('dirty', false);
  if (changed) window.Account.onData?.();
}
// One sync at a time; a failed one is retried by the next change or visit.
const sync = () => running = running.then(syncNow).catch(e => console.warn('sync', e.message));

window.Account = {
  onData: null,
  user: () => read('session')?.email || null,
  // 'on', 'off', 'blocked' by the browser, or 'none' where the browser cannot (an iPhone tab, for one)
  push() { return !canPush() ? 'none' : Notification.permission === 'denied' ? 'blocked' : read('push') && Notification.permission === 'granted' ? 'on' : 'off'; },
  pushOn, pushOff,
  // the voting functions work signed out too
  async rpc(name, body) { return call('/rest/v1/rpc/' + name, {body, token: await token().catch(() => null)}); },
  changed(key) {
    if (!SYNCED.includes(key) || !read('session')) return;
    if (key === 'lang' && read('push')) device().then(async sub => sub && save(sub, await token())).catch(() => {});
    write('dirty', true);
    clearTimeout(timer); timer = setTimeout(sync, 800);
  },
  async google() {
    const verifier = [...crypto.getRandomValues(new Uint8Array(48))].map(b => b.toString(16).padStart(2, '0')).join('');
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const challenge = btoa(String.fromCharCode(...hash)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    write('verifier', verifier);
    location.href = `${URL_}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(HERE)}&code_challenge=${challenge}&code_challenge_method=s256`;
  },
  async signIn(email, password) { keep(await call('/auth/v1/token?grant_type=password', {body: {email, password}})); await sync(); },
  // false means an email was sent to confirm the address first
  async signUp(email, password) {
    const r = await call('/auth/v1/signup?redirect_to=' + encodeURIComponent(HERE), {body: {email, password}});
    if (!r.access_token) return false;
    keep(r); await sync(); return true;
  },
  async signOut() {
    clearTimeout(timer); await sync();
    await pushOff().catch(e => console.warn('push', e.message));
    const t = read('session')?.access;
    write('session');
    // once everything is in the account, take it off this device, so the next person does not get it
    if (!read('dirty', false)) { for (const k of ['saved', 'off', 'seen', 'polls', 'owner']) write(k); window.Account.onData?.(); }
    if (t) call('/auth/v1/logout?scope=local', {token: t, method: 'POST'}).catch(() => {});
  },
  async start() {
    const q = new URLSearchParams(location.search), code = q.get('code'), verifier = read('verifier');
    if (code || q.get('error')) history.replaceState(null, '', location.pathname + '#you');
    if (code && verifier) {
      try { keep(await call('/auth/v1/token?grant_type=pkce', {body: {auth_code: code, code_verifier: verifier}})); }
      catch (e) { console.warn('sign-in', e.message); }
      write('verifier');
    }
    await sync();
    // the notification language follows the page, and a changed subscription is sent again
    const sub = read('push') && read('session') ? await device().catch(() => null) : null;
    if (sub) { write('push', sub.endpoint); await save(sub, await token()).catch(e => console.warn('push', e.message)); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }};
})();
