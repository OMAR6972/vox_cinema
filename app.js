// The website. Reads showtimes.json (written by alerts/site.py). Keeps choices in this browser only.
'use strict';

const EN = {today:'Today', next:'Next show', now:'Showing now', soon:'Coming soon', book:'Book', home:'Home', find:'Find', cinemas:'Cinemas', you:'You',
  all:'All', times:'Times', back:'Back', inmin:'in {n} min', inhr:'in {h} h {n} min', save:'Save', saved:'Saved', savedFilms:'Saved films', noSaved:'Nothing saved yet',
  none:'No times for this day at your cinemas', noNext:'No more shows today at your cinemas', cinema:'Cinema', screen:'Screen', day:'Day', time:'Time',
  bookSite:"Book on the cinema's site", openSite:"Open the cinema's page", soldOut:'Not bookable right now', noOnline:'No online booking listed for this show',
  share:'Send to friends', pickHint:'Tick the times that work for you, then send them as one ticket', sendN:'Send {n} times', sendOne:'Send 1 time', pickFirst:'Tick a time first', moreTimes:'+{n} more times', send:'Send', savePic:'Save picture', copyLink:'Copy links', sendPic:'Send picture and links', sendPdf:'Send PDF, tap a time to book', savePdf:'Save PDF', tapBook:'Tap a time to book', makePic:'Making the ticket…', viewFrom:'View from {s}', enlarge:'Enlarge', seatMap:'Seat map', copied:'Copied. Paste it in your chat', search:'Film or cinema', anyTime:'Any time', soonStart:'Next 2 hours', tonight:'From 6 PM', late:'After midnight',
  starred:'Only starred cinemas are shown', star:'Star', unstar:'Remove star from', theme:'Theme', language:'Language',
  Charcoal:'Charcoal', Black:'Black', Light:'Light', results:'Results', noResults:'Nothing matches',
  changed:'Times last changed', allCinemas:'All cinemas', details:'Details', price:'Ticket', egp:'EGP', elcNote:"Online booking for this cinema doesn't open from Egypt. Book at the box office", missed:'Could not update', error:"The showtimes didn't load. Check your connection and reload the page.", loading:'Loading showtimes', gone:'This show is no longer listed',
  newFor:'New for your films', newTimes:'{n} new', account:'Account', whySignIn:'Sign in to keep your films and cinemas on every device', withGoogle:'Continue with Google', email:'Email', password:'Password', signIn:'Sign in', signUp:'Create account', signOut:'Sign out', signedAs:'Signed in as', checkMail:'Check your email, confirm the address, then sign in', badLogin:'That did not work. Check the email and password (6 characters or more)', working:'One moment…', notify:'Notifications', notifyOn:'Turn on notifications', notifyOff:'Turn off notifications', notifyWhy:'Get told when your saved films get new times, even when this page is closed', notifyBlocked:'Notifications are blocked for this site. Allow them in the browser settings', notifyIphone:'On iPhone: tap Share, then Add to Home Screen, and open the app from there', notifyNone:'This browser cannot show notifications', notifyFail:'That did not work. In Brave, turn on Google services for push messaging in the privacy settings', seeSeats:'See the seats in 3D', fill:'Fill the seats', alerts:'Alert options', alertsHint:'Choose what you hear about. Nothing chosen means everything', alertsOff:'Turn on notifications first', alertsIn:'Sign in first, so these can reach you', allStar:'None chosen: your starred cinemas', screens:'Screen types', allScreens:'None chosen: every screen type', days:'Days', allDays:'None chosen: any day', daysQuiet:'With days chosen, new times on other days stay quiet', oneDate:'Date', addDate:'Add date', from:'From', to:'To', addRange:'Add', timeAny:'Any time', timeAround:'Around a time', timeBetween:'Between two times', addTime:'Add time', within:'within {n} min', aroundNote:'Times near yours are shown first. Other times still count', betweenNote:'Only shows in this range', soldToo:'Include sold out times', nowToo:'Send what is out now', nowAsked:'Coming at the next check', pause:'Pause this film', paused:'Paused', resume:'Resume', clearAll:'Clear all choices', remove:'Remove', roundup:'Daily roundup', roundupWhy:'One message a day with the films that are new on the site', roundupOn:'Send it', roundupAt:'Around', empty:'Empty the seats', ratings:'Ratings', full:'Full screen', closeFull:'Close', seats:'Seats', fromSeat:'From your seat', wholeHall:'Whole hall', bestSeat:'Best seat', seat:'Seat', screenFills:'Screen width in your view', offCentre:'Off centre', lookUp:'Look up to the top',
  whichHall:"The cinema doesn't say which hall this is. Pick the one on your ticket", hall:'Hall', hallNo:'No seat layout for this hall yet', seatNote:'The seat layout is the real one. Screen size and distances are estimates. This does not show which seats are free',
  drag:'Drag the picture to look around', good:'Good view', ok:'Fair', bad:'Poor', screenHere:'Screen', tooClose:'Very close to the screen', toSide:'Well off to the side', farBack:'Far from the screen', close:'A bit close', bitFar:'A bit far', fine:'Comfortable distance and angle',
  forward:'One row forward', backward:'One row back', toLeft:'Seat to the left', toRight:'Seat to the right', remember:'Choose seat {s} again on the booking site', no3d:"This device can't draw 3D. The seat map and the numbers still work"};
const AR = {today:'اليوم', next:'العرض القادم', now:'يُعرض الآن', soon:'قريباً', book:'احجز', home:'الرئيسية', find:'بحث', cinemas:'السينمات', you:'حسابي',
  all:'الكل', times:'المواعيد', back:'رجوع', inmin:'بعد {n} دقيقة', inhr:'بعد {h} ساعة و{n} دقيقة', save:'احفظ', saved:'محفوظ', savedFilms:'أفلام محفوظة', noSaved:'لا توجد أفلام محفوظة',
  none:'لا توجد مواعيد في هذا اليوم في سينماتك', noNext:'لا توجد عروض أخرى اليوم في سينماتك', cinema:'السينما', screen:'القاعة', day:'اليوم', time:'الوقت',
  bookSite:'احجز من موقع السينما', openSite:'افتح صفحة السينما', soldOut:'الحجز غير متاح حالياً', noOnline:'لا يوجد حجز إلكتروني لهذا العرض',
  share:'أرسل لأصحابك', pickHint:'علّم على المواعيد المناسبة لك وأرسلها في تذكرة واحدة', sendN:'أرسل {n} مواعيد', sendOne:'أرسل موعداً واحداً', pickFirst:'علّم على ميعاد أولاً', moreTimes:'و{n} مواعيد أخرى', send:'إرسال', savePic:'احفظ الصورة', copyLink:'انسخ الروابط', sendPic:'أرسل الصورة والروابط', sendPdf:'أرسل PDF واضغط الموعد للحجز', savePdf:'احفظ PDF', tapBook:'اضغط على الميعاد للحجز', makePic:'جارٍ رسم التذكرة…', viewFrom:'المنظر من {s}', enlarge:'كبّر', seatMap:'خريطة الكراسي', copied:'تم النسخ. الصقه في المحادثة', search:'فيلم أو سينما', anyTime:'أي وقت', soonStart:'خلال ساعتين', tonight:'من 6 مساءً', late:'بعد منتصف الليل',
  starred:'تظهر السينمات المميزة بنجمة فقط', star:'إضافة نجمة إلى', unstar:'إزالة النجمة من', theme:'المظهر', language:'اللغة',
  Charcoal:'فحمي', Black:'أسود', Light:'فاتح', results:'النتائج', noResults:'لا توجد نتائج',
  changed:'آخر تغيير للمواعيد', allCinemas:'كل السينمات', details:'التفاصيل', price:'التذكرة', egp:'جنيه', elcNote:'الحجز الإلكتروني لهذه السينما لا يفتح من مصر. احجز من شباك التذاكر', missed:'تعذر تحديث', error:'تعذر تحميل المواعيد. تأكد من الاتصال ثم أعد تحميل الصفحة.', loading:'جارٍ تحميل المواعيد', gone:'هذا العرض لم يعد موجوداً',
  newFor:'الجديد في أفلامك', newTimes:'{n} جديد', account:'الحساب', whySignIn:'سجّل الدخول لتبقى أفلامك وسينماتك على كل أجهزتك', withGoogle:'المتابعة بحساب جوجل', email:'البريد الإلكتروني', password:'كلمة السر', signIn:'تسجيل الدخول', signUp:'إنشاء حساب', signOut:'تسجيل الخروج', signedAs:'مسجّل الدخول باسم', checkMail:'افتح بريدك وأكّد العنوان ثم سجّل الدخول', badLogin:'لم ينجح ذلك. راجع البريد وكلمة السر (6 حروف على الأقل)', working:'لحظة…', notify:'الإشعارات', notifyOn:'تشغيل الإشعارات', notifyOff:'إيقاف الإشعارات', notifyWhy:'نخبرك عند ظهور مواعيد جديدة لأفلامك المحفوظة، حتى لو كانت الصفحة مغلقة', notifyBlocked:'الإشعارات محظورة لهذا الموقع. اسمح بها من إعدادات المتصفح', notifyIphone:'على آيفون: اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية وافتح التطبيق من هناك', notifyNone:'هذا المتصفح لا يعرض الإشعارات', notifyFail:'لم ينجح ذلك. في Brave شغّل خدمات جوجل للرسائل الفورية من إعدادات الخصوصية', seeSeats:'شاهد الكراسي 3D', fill:'حط ناس', alerts:'خيارات التنبيه', alertsHint:'اختر ما تريد أن تسمع عنه. بدون اختيار يصلك كل شيء', alertsOff:'شغّل الإشعارات أولاً', alertsIn:'سجّل الدخول أولاً لتصلك التنبيهات', allStar:'بدون اختيار: السينمات المميزة بنجمة', screens:'أنواع الشاشات', allScreens:'بدون اختيار: كل الشاشات', days:'الأيام', allDays:'بدون اختيار: أي يوم', daysQuiet:'عند اختيار أيام لا ننبهك بمواعيد الأيام الأخرى', oneDate:'التاريخ', addDate:'أضف التاريخ', from:'من', to:'إلى', addRange:'أضف', timeAny:'أي وقت', timeAround:'حوالي ساعة معينة', timeBetween:'بين ساعتين', addTime:'أضف الساعة', within:'خلال {n} دقيقة', aroundNote:'المواعيد القريبة تظهر أولاً، وباقي المواعيد تصلك أيضاً', betweenNote:'العروض داخل هذه الفترة فقط', soldToo:'أضف المواعيد غير المتاحة', nowToo:'أرسل المعروض الآن', nowAsked:'يصلك عند الفحص القادم', pause:'أوقف هذا الفيلم مؤقتاً', paused:'متوقف', resume:'استئناف', clearAll:'امسح كل الاختيارات', remove:'حذف', roundup:'ملخص يومي', roundupWhy:'رسالة واحدة يومياً بالأفلام الجديدة على الموقع', roundupOn:'أرسله', roundupAt:'حوالي الساعة', empty:'شيل الناس', ratings:'التقييم', full:'ملء الشاشة', closeFull:'إغلاق', seats:'الكراسي', fromSeat:'من كرسيك', wholeHall:'القاعة كلها', bestSeat:'أفضل كرسي', seat:'كرسي', screenFills:'عرض الشاشة في نظرك', offCentre:'البعد عن المنتصف', lookUp:'رفع النظر لأعلى الشاشة',
  whichHall:'السينما لا تذكر رقم القاعة. اختر القاعة المكتوبة على تذكرتك', hall:'القاعة', hallNo:'لا يوجد رسم لكراسي هذه القاعة بعد', seatNote:'توزيع الكراسي حقيقي. مقاس الشاشة والمسافات تقديرية. ولا يوضح الرسم الكراسي المتاحة',
  drag:'اسحب الصورة لتنظر حولك', good:'رؤية ممتازة', ok:'مقبولة', bad:'ضعيفة', screenHere:'الشاشة', tooClose:'قريب جداً من الشاشة', toSide:'على الجانب', farBack:'بعيد عن الشاشة', close:'قريب قليلاً', bitFar:'بعيد قليلاً', fine:'مسافة وزاوية مريحة',
  forward:'صف للأمام', backward:'صف للخلف', toLeft:'الكرسي الذي على اليسار', toRight:'الكرسي الذي على اليمين', remember:'اختر كرسي {s} مرة أخرى في موقع الحجز', no3d:'هذا الجهاز لا يعرض 3D. رسم الكراسي والأرقام تعمل'};

const THEMES = {
  Charcoal:{bg:'#141416',card:'#1E1E21',line:'rgba(255,255,255,.09)',text:'#F2F2F3',sec:'#C4C4C9',mute:'#909097'},
  Black:{bg:'#000000',card:'#121214',line:'rgba(255,255,255,.10)',text:'#F2F2F3',sec:'#C4C4C9',mute:'#8A8A92'},
  Light:{bg:'#F7F7F8',card:'#FFFFFF',line:'rgba(0,0,0,.10)',text:'#18181B',sec:'#3F3F46',mute:'#63636B'}};
const ACCENT = ['#F61B55', '#16060A', '#C90F41'];   // on dark, text on it, on light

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
  set(k, v) { try { localStorage.setItem('showtimes.' + k, JSON.stringify(v)); } catch { /* private mode */ }
    window.Account?.changed(k); }};

const S = {lang: store.get('lang', (navigator.language || '').startsWith('ar') ? 'ar' : 'en'), theme: store.get('theme', 'Charcoal'),
  saved: store.get('saved', []), off: store.get('off', []), day: null, type: 'All', slot: 'anyTime', q: '', cinema: '', hall: '', people: false, ratings: false};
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

// What has appeared for saved films since they were last opened. It lives on this device only.
const showKey = s => [s.d, s.c, s.e, s.t].join('|');
const showsOf = slug => upcoming().filter(s => s.m === slug);
function markSeen(slug) {
  const seen = store.get('seen', {}), today = now().day;
  // times already seen stay remembered until their day passes, so a cinema that drops out for a run isn't news again
  seen[slug] = [...new Set([...(seen[slug] || []).filter(k => k.slice(0, 10) >= today), ...showsOf(slug).map(showKey)])];
  store.set('seen', seen);
}
function fresh(slug) {
  const seen = store.get('seen', {})[slug];
  if (!seen) { markSeen(slug); return []; }   // just saved: what is there now is not news
  const old = new Set(seen);
  return showsOf(slug).filter(s => !old.has(showKey(s)));
}

const findShow = (slug, day, cinema, screen, t) => DATA.shows.find(x => x.m === slug && x.d === day && x.c === cinema && x.e === screen && x.t === +t);

// The seat view's files are only fetched when someone first looks at a show.
let HALLS = null, SEATS = null, loadingSeats = null;
const script = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.append(e); });
function loadSeats() {
  loadingSeats ||= Promise.all([script('seats.js'), fetch('halls.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })])
    .then(([, halls]) => { HALLS = halls; render(); })
    .catch(() => { loadingSeats = null; });
}
const hallsFor = s => HALLS ? window.Seats.candidates(HALLS, s) : [];

function seatPanel() {
  const {h, seat} = SEATS;
  const rows = document.getElementById('seatinfo');
  const item = (k, v) => `<span>${L(k)} <bdi>${Math.round(v)}°</bdi></span>`;
  rows.innerHTML = `<div class="row"><span class="grow seatname">${L('seat')} <bdi>${esc(seat.label)}</bdi></span><span class="tone ${seat.tone}">${L(seat.tone)}</span></div>
    <span style="font-size:13px">${L(seat.issue || 'fine')}</span><div class="figures">${item('screenFills', seat.angle)}${item('offCentre', seat.side)}${item('lookUp', Math.max(0, seat.up))}</div>`;
  document.getElementById('peekname').textContent = L('viewFrom').replace('{s}', seat.label);
  const map = document.getElementById('seatmap');
  map.querySelectorAll('[aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  map.children[h.seats.indexOf(seat)]?.setAttribute('aria-pressed', 'true');
  const note = document.getElementById('remember');
  if (note) note.textContent = L('remember').replace('{s}', seat.label);
}
function sit(seat) { SEATS.seat = seat; SEATS.view?.sit(seat); seatPanel(); }

function mountSeats(slug, day, cinema, screen, t) {
  const canvas = document.getElementById('hall3d');
  if (!canvas) return;
  const s = findShow(slug, day, cinema, screen, t), halls = hallsFor(s);
  const hall = halls.find(x => x.n === S.hall) || halls[0];
  const h = window.Seats.build(hall, s.e);
  SEATS = {h, seat: h.best, view: null};
  const map = document.getElementById('seatmap');
  map.style.gridTemplateColumns = `repeat(${h.columns}, 1fr)`;
  map.innerHTML = h.seats.map((x, i) => `<button class="${x.tone}${x === h.best ? ' best' : ''}" data-seat="${i}" aria-label="${esc(x.label)}" title="${esc(x.label)}" aria-pressed="false" style="grid-column:${x.col + 1};grid-row:${x.depth + 1}"></button>`).join('');
  seatPanel();
  const here = SEATS;
  (window.THREE ? Promise.resolve() : script('three.min.js')).then(() => {
    if (SEATS !== here || !canvas.isConnected) return;
    const css = getComputedStyle(document.documentElement);
    const colors = {seat: '#a3364c', picked: css.getPropertyValue('--acc').trim(), good: '#2f9e78', ok: '#c29a2e', bad: '#8c3b32'};
    here.view = window.Seats.view(canvas, h, colors, film(slug).poster && film(slug).poster.startsWith('posters/') ? film(slug).poster : '', sit, document.getElementById('peek'));
    if (S.people) here.view.people(true);
    if (S.ratings) here.view.ratings(true);
    if (here.seat !== h.best) here.view.sit(here.seat);
  }).catch(() => { const hint = document.getElementById('draghint'); hint.textContent = L('no3d'); hint.hidden = false; canvas.hidden = true; document.getElementById('peek').hidden = true; });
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
    const news = S.saved.map(slug => [slug, fresh(slug)]).filter(([, list]) => list.length);
    if (news.length) html += `<section class="col"><h2>${L('newFor')}</h2>${news.map(([slug, list]) => {
      const first = list.map(s => s.d).sort()[0], where = [...new Set(list.map(s => s.c))];
      return `<a class="line" href="#film/${encodeURIComponent(slug)}/${first}">${poster(film(slug), 'thumb')}<span class="col g4 grow"><span class="name">${bdi(film(slug).title)}</span><span class="mute">${L('newTimes').replace('{n}', list.length)} · ${date(first, {weekday:'short', day:'numeric', month:'short'})} · ${where.slice(0, 2).map(bdi).join(S.lang === 'ar' ? '، ' : ', ')}${where.length > 2 ? ' +' + (where.length - 2) : ''}</span></span></a>`; }).join('')}</section>`;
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
    if (S.saved.includes(slug)) markSeen(slug);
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
      <div class="col g12"><button class="btn quiet" data-save="${esc(slug)}" aria-pressed="${saved}">${icon('save', '', saved ? 'var(--acc)' : '')}${L(saved ? 'saved' : 'save')}</button>${saved && window.Account ? `<a class="btn quiet" href="#alerts/${encodeURIComponent(slug)}">${L('alerts')}${rules()[slug]?.paused ? ` · ${L('paused')}` : ''}</a>` : ''}${list.length ? `<a class="btn quiet" href="#pick/${encodeURIComponent(slug)}">${icon('share', 'dir')}${L('share')}</a>` : ''}</div></aside><div class="col g12">
      ${mine.length ? cinemaPick(mine) : ''}
      ${days.length ? `<div class="col g8">${dayStrip(days)}<div class="types">${types.map(t => `<button data-type="${esc(t)}" aria-pressed="${t === S.type}">${t === 'All' ? L('all') : bdi(t)}</button>`).join('')}</div></div>` : ''}
      <div class="col">${list.length ? byCinema(list) : `<span class="mute">${L(m.status === 'soon' ? 'soon' : 'none')}</span>`}</div></div></div>`;
  },

  pick(slug) {
    if (S.picking !== slug) { S.picking = slug; S.picked = []; }
    const mine = upcoming().filter(s => s.m === slug);
    const days = pickDay([...new Set(mine.map(s => s.d))].sort());
    const list = atCinema(mine.filter(s => s.d === S.day), mine).sort((a, b) => a.t - b.t);
    const groups = {};
    for (const s of list) ((groups[s.c] ||= {})[s.e] ||= []).push(s);
    const n = S.picked.length;
    return `<a class="back" href="#film/${encodeURIComponent(slug)}">${icon('back', 'dir')}${L('back')}</a>
      <div class="narrow col g12"><div class="col g4"><h1>${L('share')}</h1><span class="name">${bdi(film(slug).title)}</span><span class="mute">${L('pickHint')}</span></div>
      ${mine.length ? cinemaPick(mine) : ''}${days.length ? dayStrip(days) : ''}
      ${Object.entries(groups).map(([c, screens]) => `<section class="col g8 group"><span class="name">${bdi(c)}</span>${Object.entries(screens).map(([e, l]) => `<span class="mute">${bdi(e)}</span><div class="chips">${l.map(s => chip(clock(s.t), S.picked.includes(showKey(s)), `data-pick="${esc(showKey(s))}"`)).join('')}</div>`).join('')}</section>`).join('') || `<span class="mute">${L('none')}</span>`}
      <div class="sendbar"><button class="btn primary" data-sendpicked ${n ? '' : 'disabled'}>${icon('share', 'dir')}${n ? (n === 1 ? L('sendOne') : L('sendN').replace('{n}', n)) : L('pickFirst')}</button></div></div>`;
  },

  alerts(slug) {
    const m = film(slug), r = rules()[slug] || {}, all = DATA.shows;
    const cinemas = [...new Set([...all.map(x => x.c), ...(r.cinemas || [])])].sort();
    const ofFilm = all.filter(x => x.m === slug);
    const screens = [...new Set([...(ofFilm.length ? ofFilm : all).map(x => x.e), ...(r.exps || [])])].sort();
    const mode = S.tmode || (r.between?.length ? 'timeBetween' : r.around?.length ? 'timeAround' : 'timeAny');
    const who = window.Account?.user(), ready = who && window.Account.push() === 'on';
    const block = (title, note, body) => `<section class="col g8"><h2>${title}</h2>${note ? `<span class="mute">${note}</span>` : ''}${body}</section>`;
    const field = (label, type, id) => `<label class="field grow">${label}<input id="${id}" type="${type}"></label>`;
    const picked = list => list.length ? `<div class="chips">${list.join('')}</div>` : '';
    return `<a class="back" href="#film/${encodeURIComponent(slug)}">${icon('back', 'dir')}${L('back')}</a>
      <div class="narrow col" style="gap:24px" data-film="${esc(slug)}"><div class="col g4"><h1>${L('alerts')}</h1><span class="name">${bdi(m.title)}</span><span class="mute">${L('alertsHint')}</span></div>
      ${ready ? '' : `<a class="btn primary" href="#you">${L(who ? 'alertsOff' : 'alertsIn')}</a>`}
      ${block(L('cinemas'), L('allStar'), `<div class="chips">${cinemas.map(c => chip(bdi(c), !!r.cinemas?.includes(c), `data-acin="${esc(c)}"`)).join('')}</div>`)}
      ${block(L('screens'), L('allScreens'), `<div class="chips">${screens.map(e => chip(bdi(e), !!r.exps?.includes(e), `data-aexp="${esc(e)}"`)).join('')}</div>`)}
      ${block(L('days'), L('allDays') + '. ' + L('daysQuiet'), `<div class="chips">${WEEK.map(n => chip(weekdayName(n), !!r.weekdays?.includes(n), `data-awd="${n}"`)).join('')}</div>
        <div class="row">${field(L('oneDate'), 'date', 'a_date')}<button class="btn quiet" data-adddate>${L('addDate')}</button></div>
        <div class="row wrap">${field(L('from'), 'date', 'a_from')}${field(L('to'), 'date', 'a_to')}<button class="btn quiet" data-addrange>${L('addRange')}</button></div>
        ${picked([...(r.dates || []).map((d, i) => gone(shortDate(d), `data-rdate="${i}"`)), ...(r.ranges || []).map(([a, b], i) => gone(`${shortDate(a)} – ${shortDate(b)}`, `data-rrange="${i}"`))])}`)}
      ${block(L('time'), mode === 'timeAround' ? L('aroundNote') : mode === 'timeBetween' ? L('betweenNote') : '',
        `<div class="chips">${['timeAny', 'timeAround', 'timeBetween'].map(k => chip(L(k), k === mode, `data-tmode="${k}"`)).join('')}</div>
        ${mode === 'timeAround' ? `<div class="row wrap">${field('', 'time', 'a_time')}<select class="pick grow" data-flex aria-label="${esc(L('within').replace('{n}', ''))}">${FLEX.map(n => `<option value="${n}" ${n === (r.flex || 30) ? 'selected' : ''}>${L('within').replace('{n}', n)}</option>`).join('')}</select><button class="btn quiet" data-addtime>${L('addTime')}</button></div>
          ${picked((r.around || []).map((t, i) => gone(clock(t), `data-rtime="${i}"`)))}` : ''}
        ${mode === 'timeBetween' ? `<div class="row wrap">${field(L('from'), 'time', 'a_tfrom')}${field(L('to'), 'time', 'a_tto')}<button class="btn quiet" data-addbetween>${L('addRange')}</button></div>
          ${picked((r.between || []).map(([a, b], i) => gone(`<bdi>${clock(a)} – ${clock(b)}</bdi>`, `data-rbetween="${i}"`)))}` : ''}`)}
      <section class="col g8"><button class="btn quiet" data-asold aria-pressed="${!!r.sold}">${L('soldToo')}</button>
        <button class="btn quiet" data-anow ${r.paused ? 'disabled' : ''}>${L('nowToo')}</button>${S.asked === slug ? `<span class="mute" role="status">${L('nowAsked')}</span>` : ''}
        <button class="btn quiet" data-apause aria-pressed="${!!r.paused}">${L(r.paused ? 'resume' : 'pause')}</button>
        ${Object.keys(r).length ? `<button class="btn quiet" data-aclear>${L('clearAll')}</button>` : ''}</section></div>`;
  },

  show(slug, day, cinema, screen, t) {
    const s = findShow(slug, day, cinema, screen, t);
    const back = `<a class="back" href="#film/${encodeURIComponent(slug)}">${icon('back', 'dir')}${L('times')}</a>`;
    if (!s) return back + `<span class="mute">${L('gone')}</span>`;
    const m = film(slug), url = safeUrl(s.u);
    const note = !s.a ? L('soldOut') : s.n ? L('noOnline') : s.h === 'elc' ? L('elcNote') : '';
    const canBook = s.a && !s.n && s.h !== 'elc';
    return `${back}<div class="narrow col g12"><div class="ticket"><div class="row" style="padding:16px 16px 8px;align-items:flex-end;gap:16px"><span style="width:80px;flex:none">${poster(m)}</span><div class="col g4 grow"><span class="name">${bdi(m.title)}</span><span style="font-size:48px;font-weight:500;line-height:1.1">${clock(s.t)}</span><span class="mute">${date(s.d, {weekday:'long', day:'numeric', month:'long'})}</span></div></div>${perf}
      <div style="padding:8px 16px 16px;display:grid;grid-template-columns:80px minmax(0,1fr);gap:12px;font-size:14px"><span class="mute">${L('cinema')}</span><span>${bdi(s.c)}</span><span class="mute">${L('screen')}</span><span>${bdi(s.e)}</span>${s.p ? `<span class="mute">${L('price')}</span><span>${priceText([s])}</span>` : ''}</div></div>
      ${note ? `<span class="mute">${note}</span>` : ''}
      ${url ? `<a class="btn ${canBook ? 'primary' : 'quiet'}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${L(canBook ? 'bookSite' : 'openSite')}</a>` : ''}
      ${hallsFor(s).length ? `<a class="btn quiet" href="${esc(showLink(s).replace('#show/', '#seats/'))}">${L('seeSeats')}</a>` : ''}
      <button class="btn quiet" data-sendone="${esc(showKey(s))}" data-of="${esc(slug)}">${icon('share', 'dir')}${L('share')}</button></div>`;
  },

  seats(slug, day, cinema, screen, t) {
    const s = findShow(slug, day, cinema, screen, t);
    const back = `<a class="back" href="#show/${[slug, day, cinema, screen, t].map(encodeURIComponent).join('/')}">${icon('back', 'dir')}${L('time')}</a>`;
    if (!HALLS) return back + `<span class="mute">${L('loading')}</span>`;
    const halls = s ? hallsFor(s) : [];
    if (!halls.length) return back + `<span class="mute">${L(s ? 'hallNo' : 'gone')}</span>`;
    const i = Math.max(0, halls.findIndex(h => h.n === S.hall));
    const url = safeUrl(s.u), canBook = s.a && !s.n && s.h !== 'elc';
    const arrows = [['forward', 0, -1, '↑', 'up'], ['toLeft', -1, 0, '←', 'left'], ['backward', 0, 1, '↓', 'down'], ['toRight', 1, 0, '→', 'right']];
    return `<div class="hallhead"><a class="back" href="#show/${[slug, day, cinema, screen, t].map(encodeURIComponent).join('/')}" aria-label="${L('time')}">${icon('back', 'dir')}</a>
        <div class="col grow"><h1>${L('seats')}</h1><span class="mute">${[bdi(film(slug).title), bdi(s.c), clock(s.t)].join(' · ')}</span></div>
        ${halls.length > 1 ? `<select class="pick" data-hall aria-label="${esc(L('whichHall'))}">${halls.map((h, n) => `<option value="${esc(h.n)}" ${n === i ? 'selected' : ''}>${esc(h.n)}</option>`).join('')}</select>` : `<span class="mute">${bdi(halls[i].n)}</span>`}</div>
      ${halls.length > 1 ? `<span class="mute">${L('whichHall')}</span>` : ''}
      <div class="stage" id="stage"><canvas id="hall3d" role="img" aria-label="${L('wholeHall')}"></canvas>
        <button class="peek" id="peek" data-view3d="seat"><span id="peekname"></span><span class="grown">${L('enlarge')}</span></button>
        <div class="mini" id="mini"><div class="map" dir="ltr"><span class="mapscreen">${L('screenHere')}</span><div id="seatmap"></div></div>
          <button class="open" data-bigmap aria-label="${L('seatMap')}"></button>
          <div class="legend">${['good', 'ok', 'bad'].map(k => `<span><i class="${k}"></i>${L(k)}</span>`).join('')}</div></div>
        <button class="rate" data-ratings aria-pressed="${S.ratings}">${L('ratings')}</button>
        <span class="mute" id="draghint" hidden></span></div>
      <div class="panel"><div class="seatinfo" id="seatinfo" aria-live="polite"></div>
        ${url && canBook ? `<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${L('bookSite')}</a>` : ''}
        <div class="pad"><div class="keys" dir="ltr">${arrows.map(([k, x, z, sign, at]) => `<button class="btn quiet ${at}" data-step="${x},${z}" aria-label="${L(k)}">${sign}</button>`).join('')}</div>
          <div class="col g8 grow"><button class="btn quiet" id="modebtn" data-view3d="seat">${L('fromSeat')}</button><button class="btn quiet" data-best>${L('bestSeat')}</button><button class="btn quiet" data-people aria-pressed="${S.people}">${L(S.people ? 'empty' : 'fill')}</button></div></div>
        <span class="note">${url && canBook ? '<span id="remember"></span>. ' : ''}${L('seatNote')}</span></div>`;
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
    const who = window.Account?.user();
    const account = !window.Account ? '' : `<section class="col g12"><h2>${L('account')}</h2>${who
      ? `<span class="mute">${L('signedAs')} ${bdi(who)}</span><button class="btn" data-signout>${L('signOut')}</button>`
      : `<span class="mute">${L('whySignIn')}</span><button class="btn primary" data-google>${L('withGoogle')}</button>
        <form id="signin" class="col g8"><label class="field"><input name="email" type="email" required autocomplete="email" aria-label="${L('email')}" placeholder="${L('email')}"></label>
        <label class="field"><input name="password" type="password" required minlength="6" autocomplete="current-password" aria-label="${L('password')}" placeholder="${L('password')}"></label>
        <div class="row"><button class="btn grow" name="in">${L('signIn')}</button><button class="btn grow" name="up">${L('signUp')}</button></div>
        <span class="mute" id="signmsg" role="status"></span></form>`}</section>`;
    const state = who ? window.Account.push() : null, iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const notify = !state ? '' : `<section class="col g12"><h2>${L('notify')}</h2><span class="mute">${L(state === 'none' ? (iphone ? 'notifyIphone' : 'notifyNone') : state === 'blocked' ? 'notifyBlocked' : 'notifyWhy')}</span>${
      state === 'on' || state === 'off' ? `<button class="btn ${state === 'off' ? 'primary' : ''}" data-push="${state}">${L(state === 'on' ? 'notifyOff' : 'notifyOn')}</button><span class="mute" id="pushmsg" role="status"></span>` : ''}</section>`;
    const ru = store.get('roundup', {}), at = ru.at ?? 1080;
    const roundup = !state || state === 'none' ? '' : `<section class="col g12"><h2>${L('roundup')}</h2><span class="mute">${L('roundupWhy')}</span><button class="btn quiet" data-roundup aria-pressed="${!!ru.on}">${L('roundupOn')}</button>${ru.on ? `<label class="field">${L('roundupAt')}<input type="time" data-roundupat value="${String(Math.floor(at / 60) % 24).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}"></label>` : ''}</section>`;
    return `${header(L('you'))}<div class="narrow col" style="gap:24px">${account}${notify}${roundup}
      <section class="col g12"><h2>${L('theme')}</h2><div class="swatches">${Object.entries(THEMES).map(([k, v]) => `<button data-theme="${k}" aria-pressed="${k === S.theme}"><span style="background:${v.bg}"></span>${L(k)}</button>`).join('')}</div></section>
      <section class="col g12"><h2>${L('language')}</h2><div class="seg"><button data-lang="en" aria-pressed="${S.lang === 'en'}" lang="en">English</button><button data-lang="ar" aria-pressed="${S.lang === 'ar'}" lang="ar">العربية</button></div></section>
      <section class="col"><h2>${L('savedFilms')}</h2>${S.saved.length ? S.saved.map(x => `<div class="line"><a class="grow" href="#film/${encodeURIComponent(x)}">${bdi(film(x).title)}</a>${window.Account ? `<a class="link" href="#alerts/${encodeURIComponent(x)}">${L('alerts')}</a>` : ''}</div>`).join('') : `<span class="mute" style="margin-top:8px">${L('noSaved')}</span>`}</section></div>`;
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

// Alert options: what the notifications for one saved film are about. The sender reads the same object.
const WEEK = [0, 1, 2, 3, 4, 5, 6];
const FLEX = [15, 30, 60, 90, 120];
const mins = v => { const [h, m] = v.split(':').map(Number); return h * 60 + m; };
const rules = () => store.get('rules', {});
function setRule(slug, patch) {
  const all = rules(), r = {...all[slug], ...patch};
  for (const [k, v] of Object.entries(r)) if (v === false || v === undefined || (Array.isArray(v) && !v.length)) delete r[k];
  Object.keys(r).length ? all[slug] = r : delete all[slug];
  store.set('rules', all);
}
const flip = (list = [], v) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
const chip = (label, on, data) => `<button ${data} aria-pressed="${on}">${label}</button>`;
const gone = (label, data) => `<button ${data} aria-label="${esc(L('remove'))} ${label.replace(/<[^>]*>/g, '')}">${label}<span aria-hidden="true">×</span></button>`;
const weekdayName = n => date(`2026-03-0${n + 1}`, {weekday:'short'});   // 1 March 2026 was a Sunday
const shortDate = d => date(d, {weekday:'short', day:'numeric', month:'short'});

// The ticket is drawn first and shared on a second tap: phones only open the share list straight from a tap.
let TICKET = null;
async function makeTicket(slug, keys) {
  document.getElementById('ticket')?.remove();
  const shows = DATA.shows.filter(s => s.m === slug && keys.includes(showKey(s))).sort((a, b) => a.d.localeCompare(b.d) || a.t - b.t);
  if (!shows.length) return;
  const sheet = document.createElement('div');
  sheet.id = 'ticket';
  sheet.setAttribute('role', 'dialog');
  sheet.innerHTML = `<div class="box"><span class="mute" role="status">${L('makePic')}</span></div>`;
  document.body.append(sheet);
  const m = film(slug);
  const url = location.href.split('#')[0];
  try {
    if (!window.TicketCard) await script('share.js');
    // a time opens the cinema's booking page when there is one, and this site's page for the show when there isn't
    const bookAt = s => s.a && !s.n && s.h !== 'elc' && safeUrl(s.u) ? s.u : new URL(showLink(s), url).href;
    const info = {title: m.title, poster: m.poster?.startsWith('posters/') ? m.poster : '', rtl: S.lang === 'ar', brand: 'Omar Cinema Alerts',
      address: location.host + location.pathname.replace(/app\.html$/, ''), more: L('moreTimes'),
      rows: shows.map(s => ({time: clock(s.t), day: date(s.d, {weekday:'long', day:'numeric', month:'long'}), place: `${s.c} · ${s.e}`, url: bookAt(s),
        price: s.p ? `${[...new Set([Math.min(...s.p), Math.max(...s.p)])].join('–')} ${L('egp')}` : ''}))};
    const canvas = await window.TicketCard.draw(info);
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
    // the PDF holds every time, the picture only the first few
    const doc = window.TicketCard.pdf(await window.TicketCard.draw({...info, hint: L('tapBook'), max: info.rows.length}));
    if (!sheet.isConnected) return;
    const lines = info.rows.map(r => `${r.time} · ${r.day} · ${r.place}\n${r.url}`).join('\n\n');
    TICKET = {text: `${m.title}\n\n${lines}`, file: new File([blob], `${slug}.png`, {type: 'image/png'}), pdf: new File([doc], `${slug}.pdf`, {type: 'application/pdf'})};
    const src = canvas.toDataURL('image/png'), can = f => !!navigator.canShare?.({files: [f]});
    if (TICKET.pdfUrl) URL.revokeObjectURL(TICKET.pdfUrl);
    TICKET.pdfUrl = URL.createObjectURL(doc);
    sheet.innerHTML = `<div class="box"><img src="${src}" alt="${esc(m.title)}">
      ${can(TICKET.file) ? `<button class="btn primary" data-shareticket="file">${icon('share', 'dir')}${L('sendPic')}</button>` : ''}
      ${can(TICKET.pdf) ? `<button class="btn quiet" data-shareticket="pdf">${L('sendPdf')}</button>` : ''}
      <div class="two"><a class="btn quiet" href="${src}" download="${esc(slug)}.png">${L('savePic')}</a><a class="btn quiet" href="${TICKET.pdfUrl}" download="${esc(slug)}.pdf">${L('savePdf')}</a>
      <button class="btn quiet" data-copyticket>${L('copyLink')}</button><button class="btn quiet" data-closeticket>${L('closeFull')}</button></div></div>`;
  } catch {
    sheet.innerHTML = `<div class="box"><span class="mute">${L('error')}</span><button class="btn quiet" data-closeticket>${L('closeFull')}</button></div>`;
  }
}
async function shareTicket(kind) {
  // the PDF already holds the links; the picture goes with them written under it
  try { await navigator.share(kind === 'pdf' ? {files: [TICKET.pdf]} : {files: [TICKET.file], text: TICKET.text}); }
  catch { /* the person closed the share sheet */ }
}

function setMode(mode) {
  SEATS.view?.mode(mode);
  const stage = document.getElementById('stage'), button = document.getElementById('modebtn');
  stage.classList.toggle('seated', mode === 'seat');
  button.dataset.view3d = mode === 'seat' ? 'hall' : 'seat';
  button.textContent = L(mode === 'seat' ? 'wholeHall' : 'fromSeat');
}

function theme() {
  const t = THEMES[S.theme] || THEMES.Charcoal, a = ACCENT, light = S.theme === 'Light';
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
  const tab = ['film', 'show', 'seats', 'alerts', 'pick'].includes(name) ? 'home' : name;
  if (name !== 'alerts') S.tmode = S.asked = null;
  document.getElementById('ticket')?.remove();
  SEATS?.view?.stop();
  SEATS = null;
  document.getElementById('tabs').innerHTML = ['home', 'find', 'cinemas', 'you'].map(k => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}${L(k)}</a>`).join('');
  document.getElementById('app').dataset.view = name;
  if (DATA && (name === 'show' || name === 'seats') && !HALLS) loadSeats();
  document.getElementById('app').innerHTML = DATA ? VIEWS[name](...args) : `<span class="mute">${L('loading')}</span>`;
  if (DATA && name === 'seats' && HALLS) mountSeats(...args);
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.form) return;
  const d = b.dataset;
  if ('google' in d) { window.Account.google(); return; }
  const slug = b.closest('[data-film]')?.dataset.film;
  if (slug) {
    const r = rules()[slug] || {}, val = id => document.getElementById(id)?.value;
    const without = (k, i) => ({[k]: r[k].filter((_, n) => n !== +i)});
    const add = (k, v) => ({[k]: [...new Map([...(r[k] || []), v].map(x => [JSON.stringify(x), x])).values()]});
    let patch = null;
    if (d.acin) patch = {cinemas: flip(r.cinemas, d.acin)};
    else if (d.aexp) patch = {exps: flip(r.exps, d.aexp)};
    else if (d.awd) patch = {weekdays: flip(r.weekdays, +d.awd)};
    else if ('adddate' in d && val('a_date')) patch = add('dates', val('a_date'));
    else if ('addrange' in d && val('a_from') && val('a_to')) patch = add('ranges', [val('a_from'), val('a_to')].sort());
    else if (d.rdate) patch = without('dates', d.rdate);
    else if (d.rrange) patch = without('ranges', d.rrange);
    else if (d.tmode) { S.tmode = d.tmode; patch = {around: d.tmode === 'timeAround' ? r.around : [], between: d.tmode === 'timeBetween' ? r.between : []}; }
    else if ('addtime' in d && val('a_time')) patch = {...add('around', mins(val('a_time'))), flex: r.flex || 30};
    else if ('addbetween' in d && val('a_tfrom') && val('a_tto')) patch = add('between', [mins(val('a_tfrom')), mins(val('a_tto'))]);
    else if (d.rtime) patch = without('around', d.rtime);
    else if (d.rbetween) patch = without('between', d.rbetween);
    else if ('asold' in d) patch = {sold: !r.sold};
    else if ('anow' in d) { patch = {now: Date.now()}; S.asked = slug; }
    else if ('apause' in d) patch = {paused: !r.paused};
    else if ('aclear' in d) { patch = Object.fromEntries(Object.keys(r).map(k => [k, undefined])); S.tmode = S.asked = null; }
    if (patch) { setRule(slug, patch); render(); }
    return;
  }
  if ('roundup' in d) { const ru = store.get('roundup', {}); store.set('roundup', {...ru, on: !ru.on}); render(); return; }
  if (d.push) {
    b.disabled = true;
    window.Account[d.push === 'on' ? 'pushOff' : 'pushOn']().then(render, e => {
      console.warn('push', e.message); b.disabled = false;
      const m = document.getElementById('pushmsg'); if (m) m.textContent = L('notifyFail');
    });
    return;
  }
  if ('signout' in d) { window.Account.signOut().then(render); return; }
  // The seat view changes in place: drawing the page again would rebuild the 3D scene.
  if (SEATS && d.seat) { sit(SEATS.h.seats[+d.seat]); document.getElementById('mini').classList.remove('big'); return; }
  if (SEATS && 'bigmap' in d) { document.getElementById('mini').classList.add('big'); return; }
  if (SEATS && d.step) { const [x, z] = d.step.split(',').map(Number); sit(window.Seats.step(SEATS.h, SEATS.seat, z, x)); return; }
  if (SEATS && 'best' in d) { sit(SEATS.h.best); return; }
  if (SEATS && 'people' in d) { S.people = !S.people; SEATS.view?.people(S.people); b.setAttribute('aria-pressed', S.people); b.textContent = L(S.people ? 'empty' : 'fill'); return; }
  if (SEATS && 'ratings' in d) { S.ratings = !S.ratings; SEATS.view?.ratings(S.ratings); b.setAttribute('aria-pressed', S.ratings); return; }
  if (SEATS && d.view3d) { setMode(d.view3d); return; }
  if ('sendpicked' in d) { makeTicket(S.picking, S.picked); return; }
  if (d.sendone) { makeTicket(d.of, [d.sendone]); return; }
  if ('closeticket' in d) { document.getElementById('ticket').remove(); return; }
  if (d.shareticket) { shareTicket(d.shareticket); return; }
  if ('copyticket' in d) { navigator.clipboard?.writeText(TICKET.text).then(() => { b.textContent = L('copied'); }); return; }
  if (d.pick) { S.picked = flip(S.picked, d.pick); const y = scrollY; render(); scrollTo(0, y); return; }
  if (d.day) {
    S.day = d.day;
    // a shared link can carry a day; drop it so the tapped day wins
    const p = location.hash.split('/'); if (p[0] === '#film' && p.length > 2) history.replaceState(null, '', p.slice(0, 2).join('/'));
  } else if (d.type) S.type = d.type;
  else if (d.slot) S.slot = d.slot;
  else if (d.theme) store.set('theme', S.theme = d.theme);
  else if (d.lang) store.set('lang', S.lang = d.lang);
  else if (d.save) { store.set('saved', S.saved = S.saved.includes(d.save) ? S.saved.filter(x => x !== d.save) : [...S.saved, d.save]); if (S.saved.includes(d.save)) markSeen(d.save); }
  else if (d.star) store.set('off', S.off = S.off.includes(d.star) ? S.off.filter(x => x !== d.star) : [...S.off, d.star]);
  else return;
  render();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { document.getElementById('ticket')?.remove(); document.getElementById('mini')?.classList.remove('big'); } });
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; document.getElementById('results').innerHTML = results(); } });
document.addEventListener('change', e => { if (e.target.matches('[data-flex]')) setRule(e.target.closest('[data-film]').dataset.film, {flex: +e.target.value}); if (e.target.matches('[data-roundupat]') && e.target.value) store.set('roundup', {...store.get('roundup', {}), at: mins(e.target.value)}); if (e.target.matches('[data-cinema]')) { S.cinema = e.target.value; render(); } if (e.target.matches('[data-hall]')) { S.hall = e.target.value; render(); } });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'signin') return;
  e.preventDefault();
  const f = e.target, say = t => { const m = f.querySelector('#signmsg'); if (m) m.textContent = t; };
  const email = f.email.value.trim(), password = f.password.value;
  say(L('working'));
  try {
    if (e.submitter?.name === 'up') { if (!await window.Account.signUp(email, password)) { say(L('checkMail')); return; } }
    else await window.Account.signIn(email, password);
    render();
  } catch { say(L('badLogin')); }
});
// What arrives from the account replaces the settings in memory.
function reload() {
  Object.assign(S, {saved: store.get('saved', []), off: store.get('off', []), theme: store.get('theme', 'Charcoal'),
    lang: store.get('lang', S.lang)});
  if (!SEATS && !document.activeElement?.matches('input')) render(); else theme();
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

if (window.Account) { window.Account.onData = reload; window.Account.start().then(render); }
render();
fetch('showtimes.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => { DATA = d; BY = Object.fromEntries(d.movies.map(m => [m.slug, m])); render(); })
  .catch(() => { document.getElementById('app').textContent = L('error'); });
