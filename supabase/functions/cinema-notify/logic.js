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

// seen: {slug: [keys]} from the last run. A film seen for the first time only sets the starting point.
export function plan(data, state, seen, now) {
  const saved = Array.isArray(state.saved) ? state.saved.slice(0, 50) : [], off = new Set(state.off || []);
  const next = {}, news = [];
  for (const slug of saved) {
    const all = data.shows.filter(s => s.m === slug && s.d >= now.day);
    const before = Object.hasOwn(seen, slug) ? seen[slug] : null;
    const old = new Set(before || []);
    // past days are forgotten; a time stays remembered even if its cinema drops out for a run
    next[slug] = [...new Set([...(before || []).filter(k => k.slice(0, 10) >= now.day), ...all.map(showKey)])];
    if (!before) continue;
    const fresh = all.filter(s => !old.has(showKey(s)) && !off.has(s.c) && (s.d > now.day || s.t >= now.min));
    if (!fresh.length) continue;
    news.push({slug, title: data.movies.find(m => m.slug === slug)?.title || slug, count: fresh.length,
      first: fresh.map(s => s.d).sort()[0], cinemas: [...new Set(fresh.map(s => s.c))]});
  }
  return {seen: next, news};
}

export function message(item, lang) {
  const ar = lang === 'ar';
  const day = new Intl.DateTimeFormat(ar ? 'ar-EG-u-nu-latn' : 'en-GB', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'}).format(new Date(item.first + 'T12:00:00Z'));
  const where = item.cinemas.slice(0, 2).join(ar ? '، ' : ', ') + (item.cinemas.length > 2 ? ` +${item.cinemas.length - 2}` : '');
  return {title: item.title, body: `${ar ? (item.count === 1 ? "موعد جديد" : item.count === 2 ? "موعدان جديدان" : item.count <= 10 ? `${item.count} مواعيد جديدة` : `${item.count} موعدًا جديدًا`) : `${item.count} new ${item.count === 1 ? 'time' : 'times'}`} · ${day} · ${where}`,
    url: `app.html#film/${encodeURIComponent(item.slug)}/${item.first}`, tag: 'film-' + item.slug};
}
