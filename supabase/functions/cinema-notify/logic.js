// What is new for one person. No network here, so it can be tested on its own.
export const showKey = s => [s.d, s.c, s.e, s.t].join('|');   // the same key the website uses

// The cinema night in Cairo: shows until 5 AM belong to the day before, with minutes above 1440.
export function cairoNow(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
    .formatToParts(date).map(x => [x.type, x.value]));
  let day = `${p.year}-${p.month}-${p.day}`, min = +p.hour * 60 + +p.minute;
  if (min < 300) { min += 1440; const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); day = d.toISOString().slice(0, 10); }
  return {day, min};
}

// One film's choices, the same ones the bot's panel has. Nothing chosen means everything.
const weekday = iso => new Date(iso + 'T12:00:00Z').getUTCDay();   // 0 is Sunday
export const dayWanted = (r, d) => !(r.dates?.length || r.ranges?.length || r.weekdays?.length)
  || r.dates?.includes(d) || r.weekdays?.includes(weekday(d)) || r.ranges?.some(([a, b]) => a <= d && d <= b);
export function timeWanted(r, t) {
  if (!r.between?.length) return true;
  const m = t % 1440;
  return r.between.some(([a, b]) => a <= b ? a <= m && m <= b : m >= a || m <= b);   // a range may pass midnight
}
// minutes from the nearest wanted time, around the clock
const near = (r, t) => r.around?.length ? Math.min(...r.around.map(a => { const g = Math.abs((t % 1440) - a); return Math.min(g, 1440 - g); })) : 0;
// cinema, screen type, time and sold out. Cinemas picked for the film win over the stars.
export const matches = (s, r, off) => (r.cinemas?.length ? r.cinemas.includes(s.c) : !off.has(s.c))
  && (!r.exps?.length || r.exps.includes(s.e)) && timeWanted(r, s.t) && (r.sold || !!s.a);

// one message for each cinema, so tapping it opens that cinema's booking page
const perCinema = (slug, data, list, rule, kind) => [...new Set(list.map(s => s.c))].map(c => summary(slug, data, list.filter(s => s.c === c), rule, kind));

function summary(slug, data, list, rule, kind) {
  // times near the wanted ones come first, then the earliest day
  const far = s => near(rule, s.t) > (rule.flex || 30) ? 1 : 0;
  const best = [...list].sort((a, b) => far(a) - far(b) || a.d.localeCompare(b.d) || near(rule, a.t) - near(rule, b.t) || a.t - b.t)[0];
  const first = best.d;
  return {slug, kind, title: data.movies.find(m => m.slug === slug)?.title || slug, count: list.length, first,
    time: best.t, book: best.a && !best.n && best.h !== 'elc' && String(best.u).startsWith('https://') ? best.u : '', cinemas: [...new Set(list.map(s => s.c))]};
}

// seen: {slug: [keys], _intro: {slug: stamp}} from the last run. A film seen for the first time only sets the starting point.
export function plan(data, state, seen, now) {
  const saved = Array.isArray(state.saved) ? state.saved.slice(0, 50) : [], off = new Set(state.off || []);
  const next = {_intro: {}}, news = [];
  for (const slug of saved) {
    const rule = state.rules?.[slug] || {};
    const all = data.shows.filter(s => s.m === slug && s.d >= now.day);
    const before = Array.isArray(seen[slug]) ? seen[slug] : null;
    const old = new Set(before || []);
    // past days are forgotten; a time stays remembered even if its cinema drops out for a run.
    // A sold out time is not remembered unless wanted, so it is news if seats open up.
    next[slug] = [...new Set([...(before || []).filter(k => k.slice(0, 10) >= now.day), ...all.filter(s => s.a || rule.sold).map(showKey)])];
    if (rule.paused) { if (seen._intro?.[slug]) next._intro[slug] = seen._intro[slug]; continue; }
    if (rule.now) next._intro[slug] = rule.now;
    const ahead = all.filter(s => matches(s, rule, off) && (s.d > now.day || s.t >= now.min));
    if (rule.now && seen._intro?.[slug] !== rule.now) {   // asked to see what is out right now
      const out = ahead.filter(s => dayWanted(rule, s.d));
      if (out.length) news.push(...perCinema(slug, data, out, rule, 'now')); else delete next._intro[slug];
      continue;
    }
    if (!before) continue;
    let fresh = ahead.filter(s => !old.has(showKey(s)));
    if (before.length) fresh = fresh.filter(s => dayWanted(rule, s.d));   // a film's very first times are told whatever the day
    if (fresh.length) news.push(...perCinema(slug, data, fresh, rule, 'new'));
  }
  return {seen: next, news};
}

// Once a day after the chosen time: the films that have appeared since the last list.
export function roundup(data, state, seen, now) {
  if (!state.roundup?.on) return {seen: {}, films: []};
  const have = data.movies.map(m => m.slug), known = new Set(seen._films || []);
  if (!seen._films) return {seen: {_films: have, _roundup: seen._roundup}, films: []};
  if (seen._roundup === now.day || now.min < (state.roundup.at ?? 1080)) return {seen: {_films: seen._films, _roundup: seen._roundup}, films: []};
  return {seen: {_films: [...new Set([...known, ...have])], _roundup: now.day}, films: data.movies.filter(m => !known.has(m.slug)).map(m => m.title)};
}

const clock = (t, ar) => { const h = Math.floor(t / 60) % 24; return `${h % 12 || 12}:${String(t % 60).padStart(2, '0')} ${h < 12 ? (ar ? 'ص' : 'AM') : (ar ? 'م' : 'PM')}`; };
export function roundupMessage(films, lang) {
  const ar = lang === 'ar';
  return {title: ar ? 'أفلام جديدة' : 'New films', body: films.slice(0, 6).join(ar ? '، ' : ', ') + (films.length > 6 ? ` +${films.length - 6}` : ''), url: 'app.html#home', tag: 'roundup'};
}

export function message(item, lang) {
  const ar = lang === 'ar';
  const day = new Intl.DateTimeFormat(ar ? 'ar-EG-u-nu-latn' : 'en-GB', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'}).format(new Date(item.first + 'T12:00:00Z'));
  const where = item.cinemas.slice(0, 2).join(ar ? '، ' : ', ') + (item.cinemas.length > 2 ? ` +${item.cinemas.length - 2}` : '');
  const many = item.kind === 'now' ? (ar ? `المعروض الآن: ${item.count}` : `Out now: ${item.count} ${item.count === 1 ? 'time' : 'times'}`) : null;
  return {title: item.title, body: `${many ?? (ar ? (item.count === 1 ? "موعد جديد" : item.count === 2 ? "موعدان جديدان" : item.count <= 10 ? `${item.count} مواعيد جديدة` : `${item.count} موعدًا جديدًا`) : `${item.count} new ${item.count === 1 ? 'time' : 'times'}`)} · ${day} ${clock(item.time, ar)} · ${where}`,
    url: item.book || `app.html#film/${encodeURIComponent(item.slug)}/${item.first}`, tag: `film-${item.slug}-${item.cinemas[0]}`};
}
