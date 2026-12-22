// The website. Reads showtimes.json (written by alerts/site.py). Keeps choices in this browser only.
'use strict';

const EN = {today:'Today', next:'Next show', now:'Showing now', soon:'Coming soon', book:'Book', home:'Home', find:'Find', cinemas:'Cinemas', you:'You',
  all:'All', times:'Times', back:'Back', inmin:'in {n} min', inhr:'in {h} h {n} min', save:'Save', saved:'Saved', savedFilms:'Saved films', noSaved:'Nothing saved yet',
  none:'No times for this day at your cinemas', noNext:'No more shows today at your cinemas', cinema:'Cinema', screen:'Screen', day:'Day', time:'Time',
  bookSite:"Book on the cinema's site", openSite:"Open the cinema's page", soldOut:'Not bookable right now', noOnline:'No online booking listed for this show',
  share:'Send to friends', copied:'Copied. Paste it in your chat', search:'Film or cinema', anyTime:'Any time', soonStart:'Next 2 hours', tonight:'From 6 PM', late:'After midnight',
  starred:'Only starred cinemas are shown', star:'Star', unstar:'Remove star from', theme:'Theme', accent:'Accent colour', language:'Language',
  Charcoal:'Charcoal', Black:'Black', Light:'Light', Pink:'Pink', Amber:'Amber', Teal:'Teal', Green:'Green', results:'Results', noResults:'Nothing matches',
  changed:'Times last changed', allCinemas:'All cinemas', details:'Details', price:'Ticket', egp:'EGP', elcNote:"Online booking for this cinema doesn't open from Egypt. Book at the box office", missed:'Could not update', error:"The showtimes didn't load. Check your connection and reload the page.", loading:'Loading showtimes', gone:'This show is no longer listed'};
const AR = {today:'اليوم', next:'العرض القادم', now:'يُعرض الآن', soon:'قريباً', book:'احجز', home:'الرئيسية', find:'بحث', cinemas:'السينمات', you:'حسابي',
  all:'الكل', times:'المواعيد', back:'رجوع', inmin:'بعد {n} دقيقة', inhr:'بعد {h} ساعة و{n} دقيقة', save:'احفظ', saved:'محفوظ', savedFilms:'أفلام محفوظة', noSaved:'لا توجد أفلام محفوظة',
  none:'لا توجد مواعيد في هذا اليوم في سينماتك', noNext:'لا توجد عروض أخرى اليوم في سينماتك', cinema:'السينما', screen:'القاعة', day:'اليوم', time:'الوقت',
  bookSite:'احجز من موقع السينما', openSite:'افتح صفحة السينما', soldOut:'الحجز غير متاح حالياً', noOnline:'لا يوجد حجز إلكتروني لهذا العرض',
  share:'أرسل لأصحابك', copied:'تم النسخ. الصقه في المحادثة', search:'فيلم أو سينما', anyTime:'أي وقت', soonStart:'خلال ساعتين', tonight:'من 6 مساءً', late:'بعد منتصف الليل',
  starred:'تظهر السينمات المميزة بنجمة فقط', star:'إضافة نجمة إلى', unstar:'إزالة النجمة من', theme:'المظهر', accent:'اللون المميز', language:'اللغة',
  Charcoal:'فحمي', Black:'أسود', Light:'فاتح', Pink:'وردي', Amber:'كهرماني', Teal:'فيروزي', Green:'أخضر', results:'النتائج', noResults:'لا توجد نتائج',
  changed:'آخر تغيير للمواعيد', allCinemas:'كل السينمات', details:'التفاصيل', price:'التذكرة', egp:'جنيه', elcNote:'الحجز الإلكتروني لهذه السينما لا يفتح من مصر. احجز من شباك التذاكر', missed:'تعذر تحديث', error:'تعذر تحميل المواعيد. تأكد من الاتصال ثم أعد تحميل الصفحة.', loading:'جارٍ تحميل المواعيد', gone:'هذا العرض لم يعد موجوداً'};

const THEMES = {
  Charcoal:{bg:'#141416',card:'#1E1E21',line:'rgba(255,255,255,.09)',text:'#F2F2F3',sec:'#C4C4C9',mute:'#909097'},
  Black:{bg:'#000000',card:'#121214',line:'rgba(255,255,255,.10)',text:'#F2F2F3',sec:'#C4C4C9',mute:'#8A8A92'},
  Light:{bg:'#F7F7F8',card:'#FFFFFF',line:'rgba(0,0,0,.10)',text:'#18181B',sec:'#3F3F46',mute:'#63636B'}};
// [on dark, text on it, on light]
const ACCENTS = {Pink:['#F61B55','#16060A','#C90F41'], Amber:['#F2B632','#1A1204','#8A5A00'], Teal:['#3CC4D6','#04181C','#0B6B78'], Green:['#57C77F','#05180C','#1C7A41']};

const ICONS = {
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h5v-6h4v6h5V9"/>', find:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.9-3.9"/>',
  cinemas:'<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  you:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>', back:'<path d="m15 18-6-6 6-6"/>',
  save:'<path d="M6 3h12v18l-6-4-6 4z"/>', share:'<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>'};
const icon = (n, cls = '', fill = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"${fill ? ` style="fill:${fill}"` : ''}>${ICONS[n]}</svg>`;

// Every text that came from a cinema goes through esc() before it reaches the page.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('showtimes.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('showtimes.' + k, JSON.stringify(v)); } catch { /* private mode */ } }};

const S = {lang: store.get('lang', (navigator.language || '').startsWith('ar') ? 'ar' : 'en'), theme: store.get('theme', 'Charcoal'),
  accent: store.get('accent', 'Pink'), saved: store.get('saved', []), off: store.get('off', []), day: null, type: 'All', slot: 'anyTime', q: '', cinema: ''};
let DATA = null, BY = {};
const L = k => (S.lang === 'ar' ? AR : EN)[k];
const locale = () => S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';

// The cinema night: shows until 5 AM belong to the day before, and have minutes above 1440.
function now() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'})
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  let day = `${p.year}-${p.month}-${p.day}`, min = +p.hour * 60 + +p.minute;
  if (min < 300) { min += 1440; const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); day = d.toISOString().slice(0, 10); }
  return {day, min};
}
const date = (iso, o) => new Intl.DateTimeFormat(locale(), {timeZone:'UTC', ...o}).format(new Date(iso + 'T12:00:00Z'));
const clock = t => {
  const h = Math.floor(t / 60) % 24, ar = S.lang === 'ar';
  return `${h % 12 || 12}:${String(t % 60).padStart(2, '0')} ${h < 12 ? (ar ? 'ص' : 'AM') : (ar ? 'م' : 'PM')}`;
};
const upcoming = () => { const n = now(); return DATA.shows.filter(s => (s.d > n.day || (s.d === n.day && s.t >= n.min)) && !S.off.includes(s.c)); };
const film = slug => BY[slug] || {slug, title: slug, poster: ''};
const bdi = s => `<bdi>${esc(s)}</bdi>`;

function poster(m, cls = '') {
  const src = m.poster && (m.poster.startsWith('posters/') || safeUrl(m.poster)) ? m.poster : '';
  return src ? `<img class="poster ${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="poster blank ${cls}">${cls ? '' : bdi(m.title)}</span>`;
}
const priceText = list => {
  const all = list.flatMap(s => s.p || []);
  if (!all.length) return '';
  const lo = Math.min(...all), hi = Math.max(...all);
  return `<bdi>${lo === hi ? lo : lo + '–' + hi} ${L('egp')}</bdi>`;
};
const showLink = s => '#show/' + [s.m, s.d, s.c, s.e, s.t].map(encodeURIComponent).join('/');
const perf = '<div class="perf"><i></i><i></i><b></b></div>';
const header = (title, sub = '') => `<header class="row"><div class="grow"><h1>${title}</h1>${sub ? `<span class="mute">${sub}</span>` : ''}</div><img src="logo.png" alt="" width="36" height="36" style="border-radius:8px"></header>`;
const card = m => `<a class="col g4" href="#film/${encodeURIComponent(m.slug)}">${poster(m)}<span style="font-size:14px;font-weight:500;margin-top:4px">${bdi(m.title)}</span></a>`;
const dayStrip = days => `<div class="days">${days.map(d => `<button data-day="${d}" aria-pressed="${d === S.day}"><span>${d === now().day ? L('today') : date(d, {weekday:'short'})}</span><b>${+d.slice(8)}</b></button>`).join('')}</div>`;

function pickDay(days) { if (!days.includes(S.day)) S.day = days[0] || now().day; return days; }

function cinemaPick(shows) {
  const names = [...new Set(shows.map(s => s.c))].sort();
  return `<select class="pick" data-cinema aria-label="${L('cinema')}"><option value="">${L('allCinemas')}</option>${names.map(c => `<option value="${esc(c)}" ${c === S.cinema ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
}
const atCinema = (list, all) => S.cinema && all.some(s => s.c === S.cinema) ? list.filter(s => s.c === S.cinema) : list;

function byCinema(shows) {
  const out = {};
  for (const s of shows) ((out[s.c] ||= {})[s.e] ||= []).push(s);
  return Object.entries(out).map(([c, screens]) => `<section class="cinema col g8"><span class="name">${bdi(c)}</span>${Object.entries(screens).map(([e, list]) =>
    `<div class="screen"><div>${bdi(e)}${priceText(list) ? `<span class="mute" style="display:block;white-space:nowrap">${priceText(list)}</span>` : ''}</div><div class="times">${list.map(s => `<a class="${s.a ? '' : 'off'}" href="${esc(showLink(s))}">${clock(s.t)}</a>`).join('')}</div></div>`).join('')}</section>`).join('');
}

const VIEWS = {
  home() {
    const up = upcoming(), n = now();
    const today = up.filter(s => s.d === n.day && s.a).sort((a, b) => a.t - b.t);
    const next = today.find(s => S.saved.includes(s.m)) || today[0];
    const playing = [...new Set(up.map(s => s.m))].map(film);
    const count = slug => new Set(up.filter(s => s.m === slug).map(s => s.c)).size;
    playing.sort((a, b) => (S.saved.includes(b.slug) - S.saved.includes(a.slug)) || count(b.slug) - count(a.slug) || a.title.localeCompare(b.title));
    const soon = DATA.movies.filter(m => m.status === 'soon' && !up.some(s => s.m === m.slug));
    let html = header(L('today'), date(n.day, {weekday:'long', day:'numeric', month:'long'}));
    if (next) {
      const m = film(next.m), mins = next.t - n.min;
      const when = mins < 60 ? L('inmin').replace('{n}', mins) : L('inhr').replace('{h}', Math.floor(mins / 60)).replace('{n}', mins % 60);
      html += `<section class="col g12"><h2>${L('next')}</h2><a class="ticket col" href="${esc(showLink(next))}"><span class="row" style="padding:16px 16px 8px">${poster(m, 'thumb')}<span class="col g4 grow"><span class="name">${bdi(m.title)}</span><span class="mute">${bdi(next.c)} · ${bdi(next.e)}</span></span></span>${perf}<span class="row" style="padding:8px 16px 16px;align-items:baseline"><span style="font-size:28px;font-weight:500">${clock(next.t)}</span><span class="mute grow">${when}</span><span class="link" style="min-height:0">${L(next.h === 'elc' || next.n ? 'details' : 'book')}</span></span></a></section>`;
    } else html += `<span class="mute">${L('noNext')}</span>`;
    if (playing.length) html += `<section class="col g12"><h2>${L('now')}</h2><div class="grid">${playing.map(card).join('')}</div></section>`;
    if (soon.length) html += `<section class="col g12"><h2>${L('soon')}</h2><div class="grid">${soon.map(card).join('')}</div></section>`;
    html += `<span class="mute">${L('changed')} ${new Intl.DateTimeFormat(locale(), {timeZone:'Africa/Cairo', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(new Date(DATA.updated))}</span>`;
    if (DATA.missed?.length) html += `<span class="mute">${L('missed')}: ${DATA.missed.map(bdi).join('، ')}</span>`;
    return html;
  },

  film(slug, day) {
    const m = film(slug), mine = upcoming().filter(s => s.m === slug);
    if (day) S.day = day;
    const days = pickDay([...new Set(mine.map(s => s.d))].sort());
    const onDay = atCinema(mine.filter(s => s.d === S.day), mine);
    const types = ['All', ...new Set(onDay.map(s => s.e))];
    if (!types.includes(S.type)) S.type = 'All';
    const list = onDay.filter(s => S.type === 'All' || s.e === S.type);
    const saved = S.saved.includes(slug);
    return `<a class="back" href="#home">${icon('back', 'dir')}${L('home')}</a>
      <div class="film"><aside class="col g12"><div class="row hero"><span class="art">${poster(m)}</span><div class="col g4 grow"><h1>${bdi(m.title)}</h1>${m.release && !mine.length ? `<span class="mute">${bdi(m.release)}</span>` : ''}</div></div>
      <div class="col g12"><button class="btn quiet" data-save="${esc(slug)}" aria-pressed="${saved}">${icon('save', '', saved ? 'var(--acc)' : '')}${L(saved ? 'saved' : 'save')}</button>${list.length ? `<button class="btn quiet" data-share="${esc(slug)}">${icon('share', 'dir')}${L('share')}</button>` : ''}</div></aside><div class="col g12">
      ${mine.length ? cinemaPick(mine) : ''}
      ${days.length ? `<div class="col g8">${dayStrip(days)}<div class="types">${types.map(t => `<button data-type="${esc(t)}" aria-pressed="${t === S.type}">${t === 'All' ? L('all') : bdi(t)}</button>`).join('')}</div></div>` : ''}
      <div class="col">${list.length ? byCinema(list) : `<span class="mute">${L(m.status === 'soon' ? 'soon' : 'none')}</span>`}</div></div></div>`;
  },

  show(slug, day, cinema, screen, t) {
    const s = DATA.shows.find(x => x.m === slug && x.d === day && x.c === cinema && x.e === screen && x.t === +t);
    const back = `<a class="back" href="#film/${encodeURIComponent(slug)}">${icon('back', 'dir')}${L('times')}</a>`;
    if (!s) return back + `<span class="mute">${L('gone')}</span>`;
    const m = film(slug), url = safeUrl(s.u);
    const note = !s.a ? L('soldOut') : s.n ? L('noOnline') : s.h === 'elc' ? L('elcNote') : '';
    const canBook = s.a && !s.n && s.h !== 'elc';
    return `${back}<div class="narrow col g12"><div class="ticket"><div class="row" style="padding:16px 16px 8px;align-items:flex-end;gap:16px"><span style="width:80px;flex:none">${poster(m)}</span><div class="col g4 grow"><span class="name">${bdi(m.title)}</span><span style="font-size:48px;font-weight:500;line-height:1.1">${clock(s.t)}</span><span class="mute">${date(s.d, {weekday:'long', day:'numeric', month:'long'})}</span></div></div>${perf}
      <div style="padding:8px 16px 16px;display:grid;grid-template-columns:80px minmax(0,1fr);gap:12px;font-size:14px"><span class="mute">${L('cinema')}</span><span>${bdi(s.c)}</span><span class="mute">${L('screen')}</span><span>${bdi(s.e)}</span>${s.p ? `<span class="mute">${L('price')}</span><span>${priceText([s])}</span>` : ''}</div></div>
      ${note ? `<span class="mute">${note}</span>` : ''}
      ${url ? `<a class="btn ${canBook ? 'primary' : 'quiet'}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${L(canBook ? 'bookSite' : 'openSite')}</a>` : ''}
      <button class="btn quiet" data-send="${esc(showLink(s))}">${icon('share', 'dir')}${L('share')}</button></div>`;
  },

  find() {
    const up = upcoming();
    const days = pickDay([...new Set(up.map(s => s.d))].sort());
    const slots = ['anyTime', 'soonStart', 'tonight', 'late'];
    return `${header(L('find'))}<label class="field">${icon('find')}<input id="q" type="search" value="${esc(S.q)}" aria-label="${L('search')}" placeholder="${L('search')}"></label>
      <section class="col g12"><h2>${L('day')}</h2>${dayStrip(days)}<div class="types">${slots.map(k => `<button data-slot="${k}" aria-pressed="${k === S.slot}">${L(k)}</button>`).join('')}</div></section>
      ${cinemaPick(up)}<div id="results" class="col results">${results()}</div>`;
  },

  cinemas() {
    const all = [...new Set(DATA.shows.map(s => s.c))].sort();
    return `${header(L('cinemas'), L('starred'))}<div class="col narrow">${all.map(c => { const on = !S.off.includes(c);
      return `<div class="line"><span class="grow name">${bdi(c)}</span><button data-star="${esc(c)}" aria-pressed="${on}" aria-label="${esc(L(on ? 'unstar' : 'star') + ' ' + c)}" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:var(--${on ? 'acc' : 'mute'})">${icon('star', '', on ? 'var(--acc)' : '')}</button></div>`; }).join('')}</div>`;
  },

  you() {
    const light = S.theme === 'Light';
    return `${header(L('you'))}<div class="narrow col" style="gap:24px">
      <section class="col g12"><h2>${L('theme')}</h2><div class="swatches">${Object.entries(THEMES).map(([k, v]) => `<button data-theme="${k}" aria-pressed="${k === S.theme}"><span style="background:${v.bg}"></span>${L(k)}</button>`).join('')}</div></section>
      <section class="col g12"><h2>${L('accent')}</h2><div class="row">${Object.entries(ACCENTS).map(([k, v]) => `<button class="dot" data-accent="${k}" aria-pressed="${k === S.accent}" aria-label="${L(k)}"><span style="background:${v[light ? 2 : 0]}"></span></button>`).join('')}</div></section>
      <section class="col g12"><h2>${L('language')}</h2><div class="seg"><button data-lang="en" aria-pressed="${S.lang === 'en'}" lang="en">English</button><button data-lang="ar" aria-pressed="${S.lang === 'ar'}" lang="ar">العربية</button></div></section>
      <section class="col"><h2>${L('savedFilms')}</h2>${S.saved.length ? S.saved.map(x => `<a class="line" href="#film/${encodeURIComponent(x)}">${bdi(film(x).title)}</a>`).join('') : `<span class="mute" style="margin-top:8px">${L('noSaved')}</span>`}</section></div>`;
  }};

function results() {
  const n = now(), q = S.q.trim().toLowerCase();
  const fits = {anyTime: () => true, soonStart: s => s.d === n.day && s.t >= n.min && s.t <= n.min + 120, tonight: s => s.t >= 18 * 60, late: s => s.t >= 1440}[S.slot];
  const list = atCinema(upcoming(), upcoming()).filter(s => s.d === S.day && fits(s) && (!q || film(s.m).title.toLowerCase().includes(q) || s.c.toLowerCase().includes(q)));
  const films = {};
  for (const s of list) (films[s.m] ||= []).push(s);
  const rows = Object.entries(films).sort((a, b) => film(a[0]).title.localeCompare(film(b[0]).title));
  return rows.length ? rows.map(([slug, l]) => `<a class="line" href="#film/${encodeURIComponent(slug)}/${S.day}">${poster(film(slug), 'thumb')}<span class="col g4 grow"><span class="name">${bdi(film(slug).title)}</span><span class="mute">${[...new Set(l.map(s => s.t))].sort((a, b) => a - b).slice(0, 5).map(clock).join('  ')}</span></span></a>`).join('') : `<span class="mute">${L('noResults')}</span>`;
}

async function send(text, link, button) {
  const url = new URL(link, location.href.split('#')[0]).href;
  try {
    if (navigator.share) { await navigator.share({text, url}); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    button.textContent = L('copied');
  } catch { /* the person closed the share sheet, or the browser refused */ }
}

function theme() {
  const t = THEMES[S.theme] || THEMES.Charcoal, a = ACCENTS[S.accent] || ACCENTS.Pink, light = S.theme === 'Light';
  const r = document.documentElement;
  for (const [k, v] of Object.entries(t)) r.style.setProperty('--' + k, v);
  r.style.setProperty('--acc', a[light ? 2 : 0]);
  r.style.setProperty('--on', light ? '#FFFFFF' : a[1]);
  r.style.colorScheme = light ? 'light' : 'dark';
  r.lang = S.lang; r.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelector('meta[name=theme-color]').content = t.bg;
}

function render() {
  theme();
  const [view, ...args] = location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  const name = Object.hasOwn(VIEWS, view) ? view : 'home';
  const tab = name === 'film' || name === 'show' ? 'home' : name;
  document.getElementById('tabs').innerHTML = ['home', 'find', 'cinemas', 'you'].map(k => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}${L(k)}</a>`).join('');
  document.getElementById('app').dataset.view = name;
  document.getElementById('app').innerHTML = DATA ? VIEWS[name](...args) : `<span class="mute">${L('loading')}</span>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.day) {
    S.day = d.day;
    // a shared link can carry a day; drop it so the tapped day wins
    const p = location.hash.split('/'); if (p[0] === '#film' && p.length > 2) history.replaceState(null, '', p.slice(0, 2).join('/'));
  } else if (d.type) S.type = d.type;
  else if (d.slot) S.slot = d.slot;
  else if (d.theme) store.set('theme', S.theme = d.theme);
  else if (d.accent) store.set('accent', S.accent = d.accent);
  else if (d.lang) store.set('lang', S.lang = d.lang);
  else if (d.save) store.set('saved', S.saved = S.saved.includes(d.save) ? S.saved.filter(x => x !== d.save) : [...S.saved, d.save]);
  else if (d.star) store.set('off', S.off = S.off.includes(d.star) ? S.off.filter(x => x !== d.star) : [...S.off, d.star]);
  else if (d.send) {
    const [, slug, day, cinema, screen, t] = d.send.split('/').map(decodeURIComponent);
    send(`${film(slug).title}\n${cinema} · ${screen}\n${date(day, {weekday:'long', day:'numeric', month:'long'})}, ${clock(+t)}`, d.send, b); return;
  } else if (d.share) {
    const mine = upcoming().filter(s => s.m === d.share);
    const list = atCinema(mine, mine).filter(s => s.d === S.day && (S.type === 'All' || s.e === S.type));
    const cinemas = {};
    for (const s of list) (cinemas[`${s.c} · ${s.e}`] ||= []).push(clock(s.t));
    send(`${film(d.share).title}\n${date(S.day, {weekday:'long', day:'numeric', month:'long'})}\n${Object.entries(cinemas).map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n')}`,
      `#film/${encodeURIComponent(d.share)}/${S.day}`, b); return;
  } else return;
  render();
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; document.getElementById('results').innerHTML = results(); } });
document.addEventListener('change', e => { if (e.target.matches('[data-cinema]')) { S.cinema = e.target.value; render(); } });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

render();
fetch('showtimes.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => { DATA = d; BY = Object.fromEntries(d.movies.map(m => [m.slug, m])); render(); })
  .catch(() => { document.getElementById('app').textContent = L('error'); });
