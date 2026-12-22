// The seat view: a hall's real seat layout in 3D, and how the screen looks from each seat.
// Layouts come from halls.json (tools/halls.py). Screen size, row depth and slope are estimates for the kind of hall.
'use strict';

window.Seats = (() => {
  // ---- which hall a show is in ----
  const norm = s => String(s || '').trim().toUpperCase();
  const byName = (a, b) => a.n.localeCompare(b.n, undefined, {numeric: true});

  // Returns the halls this show could be in. One hall: we know it. Several: the person picks. None: no layout.
  function candidates(halls, show) {
    const list = halls[show.c] || [];
    const format = norm(show.e);
    if (show.h === 'scene') {
      let named = '';
      try { named = norm(new URL(show.u).searchParams.get('hall')); } catch { /* no booking link */ }
      // Scene numbers its luxury halls (Premiere 2); one layout was recorded for them.
      const special = ['PREMIERE', 'IMAX'].find(k => format.startsWith(k) || named.startsWith(k));
      if (special) return list.filter(h => norm(h.n) === special);
      if (named) return list.filter(h => norm(h.n) === named);
    }
    if (format === 'STANDARD' || format.startsWith('STANDARD ')) {
      return list.filter(h => (!h.f.length || norm(h.f[0]) === 'STANDARD') && !norm(h.n).startsWith('VIP')).sort(byName);
    }
    return list.filter(h => h.f.some(f => norm(f) === format) || norm(h.n).replace(/\d+$/, '') === format).sort(byName);
  }

  // ---- the hall in metres. x: right of centre facing the screen; z: away from the screen; y: up ----
  function geometry(formats, columns, depths) {
    const f = formats.join(' ').toUpperCase();
    const walls = seat => columns * seat + 2.6;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const fit = (seat, rowDepth, lo, hi) => clamp(Math.min(walls(seat) * .8, .5 * (4.5 + (depths - 1) * rowDepth)), lo, hi);
    if (f.includes('IMAX')) return {screen: clamp(walls(.56) - 1, 18, 22), ratio: 1.9, bottom: .7, first: 5.5, row: 1.1, seat: .56, rise: .38, ideal: [48, 68], curve: 1.4};
    if (formats.some(x => norm(x) === 'MAX')) return {screen: clamp(walls(.55) - 1, 14, 17), ratio: 2, bottom: 1, first: 5.5, row: 1.1, seat: .55, rise: .34, ideal: [42, 60], curve: .9};
    if (/4DX|MX4D|4D/.test(f)) return {screen: 10, ratio: 2, bottom: 1.4, first: 5, row: 1.5, seat: .75, rise: .5, ideal: [38, 55], curve: .3};
    if (/\b(PREMIERE|VIP|GOLD|DINE)/.test(f)) { const w = fit(.9, 1.6, 6, 12); return {screen: w, ratio: 2, bottom: 1.2, first: clamp(w * .42, 3.5, 5), row: 1.6, seat: .9, rise: .45, ideal: [34, 46], curve: .2}; }
    const w = fit(.55, 1.05, 7, 15);
    return {screen: w, ratio: 2, bottom: 1.3, first: clamp(w * .38, 3.5, 5.5), row: 1.05, seat: .55, rise: .3, ideal: [34, 46], curve: .3};
  }

  const deg = r => r * 180 / Math.PI;

  function build(hall, formatHint) {
    const seats = [];
    let columns = 0;
    hall.r.forEach((line, depth) => {
      const bar = line.indexOf('|');
      const row = line.slice(0, bar), cells = line.slice(bar + 1).trim().split(/\s+/);
      columns = Math.max(columns, cells.length);
      cells.forEach((num, col) => { if (num !== '.' && num) seats.push({row, num, col, depth, label: row + num}); });
    });
    const g = geometry(hall.f.length ? hall.f : [formatHint || ''], columns, hall.r.length);
    g.height = g.screen / g.ratio;
    const mid = (g.ideal[0] + g.ideal[1]) / 2;
    for (const s of seats) {
      s.x = (s.col - (columns - 1) / 2) * g.seat;
      s.z = g.first + s.depth * g.row;
      s.y = s.depth * g.rise;
      s.angle = deg(2 * Math.atan(g.screen / 2 / s.z));
      s.side = deg(Math.atan(Math.abs(s.x) / s.z));
      s.up = deg(Math.atan((g.bottom + g.height - (s.y + 1.15)) / s.z));
      let score = 1;
      if (s.angle < g.ideal[0]) score -= (g.ideal[0] - s.angle) / 25;
      if (s.angle > g.ideal[1]) score -= (s.angle - g.ideal[1]) / 18;
      if (s.side > 15) score -= (s.side - 15) / 25;
      if (s.up > 30) score -= (s.up - 30) / 15;
      s.score = Math.max(0, Math.min(1, score));
      s.tone = s.score >= .85 ? 'good' : s.score >= .55 ? 'ok' : 'bad';
      s.issue = s.up > 32 || s.angle > g.ideal[1] + 12 ? 'tooClose' : s.side > 22 ? 'toSide' : s.angle < g.ideal[0] - 6 ? 'farBack'
        : s.angle > g.ideal[1] ? 'close' : s.angle < g.ideal[0] ? 'bitFar' : '';
      s.miss = Math.abs(s.angle - mid) + s.side * .5;
    }
    const best = seats.reduce((a, b) => b.score > a.score + 1e-6 || (Math.abs(b.score - a.score) <= 1e-6 && b.miss < a.miss) ? b : a);
    return {seats, columns, depths: hall.r.length, g, best};
  }

  // The seat one step away: dz rows towards the back, dx seats to the right.
  function step(h, seat, dz, dx) {
    if (dx) {
      const next = h.seats.filter(s => s.depth === seat.depth && (s.col - seat.col) * dx > 0).sort((a, b) => Math.abs(a.col - seat.col) - Math.abs(b.col - seat.col))[0];
      return next || seat;
    }
    for (let d = seat.depth + dz; d >= 0 && d < h.depths; d += dz) {
      const row = h.seats.filter(s => s.depth === d);
      if (row.length) return row.sort((a, b) => Math.abs(a.col - seat.col) - Math.abs(b.col - seat.col))[0];
    }
    return seat;
  }

  // ---- 3D ----
  function view(canvas, h, colors, posterUrl) {
    const T = window.THREE, g = h.g;
    const renderer = new T.WebGLRenderer({canvas, antialias: true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new T.Scene();
    scene.background = new T.Color('#08080a');
    const camera = new T.PerspectiveCamera(60, 4 / 3, .1, 200);
    scene.add(new T.HemisphereLight('#aab2c8', '#17131a', 1.1));
    const lamp = new T.DirectionalLight('#cfdcff', .8);
    lamp.position.set(0, g.bottom + g.height, 0);
    scene.add(lamp);

    const width = h.columns * g.seat + 2.6, back = g.first + h.depths * g.row + 1;
    const box = (w, ht, d, color, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, ht, d), new T.MeshStandardMaterial({color, roughness: 1})); m.position.set(x, y, z); scene.add(m); };
    box(width, .1, g.first, '#121216', 0, -.05, g.first / 2);
    for (let d = 0; d < h.depths; d++) {
      const top = d * g.rise;
      box(width, top + .1, g.row, d % 2 ? '#15151a' : '#18181e', 0, top / 2 - .05, g.first + d * g.row);
    }

    // the screen, curved towards the seats, showing the film's poster cropped to fit
    const plane = new T.PlaneGeometry(g.screen, g.height, 32, 1);
    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, g.curve * (pos.getX(i) / (g.screen / 2)) ** 2);
    const face = new T.MeshBasicMaterial({color: '#dfe6f5'});
    const screen = new T.Mesh(plane, face);
    screen.position.set(0, g.bottom + g.height / 2, 0);
    scene.add(screen);
    if (posterUrl) new T.TextureLoader().load(posterUrl, tex => {
      tex.colorSpace = T.SRGBColorSpace;
      const image = tex.image, keep = (image.width / image.height) / g.ratio;
      if (keep < 1) { tex.repeat.set(1, keep); tex.offset.set(0, (1 - keep) * .65); } else { tex.repeat.set(1 / keep, 1); tex.offset.set((1 - 1 / keep) / 2, 0); }
      face.map = tex; face.color.set('#ffffff'); face.needsUpdate = true; draw();
    });

    const parts = [new T.BoxGeometry(g.seat * .82, .14, .46).translate(0, .43, -.02), new T.BoxGeometry(g.seat * .82, .56, .12).translate(0, .66, .24)];
    const meshes = parts.map(p => { const m = new T.InstancedMesh(p, new T.MeshStandardMaterial({roughness: .75}), h.seats.length); scene.add(m); return m; });
    const at = new T.Matrix4(), tint = new T.Color();
    h.seats.forEach((s, i) => meshes.forEach(m => m.setMatrixAt(i, at.makeTranslation(s.x, s.y, s.z))));

    let seat = h.best, mode = 'seat', yaw = 0, pitch = 0, orbit = {a: .5, b: .75}, from = null, frame = 0, drag = null;
    const eye = new T.Vector3(), look = new T.Vector3(), now = new T.Vector3(), aim = new T.Vector3();

    function paint() {
      h.seats.forEach((s, i) => meshes.forEach(m => m.setColorAt(i, tint.set(s === seat ? colors.picked : colors.seat))));
      meshes.forEach(m => { m.instanceColor.needsUpdate = true; });
    }
    function goal() {
      if (mode === 'seat') {
        eye.set(seat.x, seat.y + 1.15, seat.z);
        const dx = -seat.x, dy = g.bottom + g.height / 2 - eye.y, dz = -seat.z;
        const a = Math.atan2(dx, -dz) + yaw, b = Math.atan2(dy, Math.hypot(dx, dz)) + pitch;
        look.set(eye.x + Math.sin(a) * Math.cos(b) * 10, eye.y + Math.sin(b) * 10, eye.z - Math.cos(a) * Math.cos(b) * 10);
      } else {
        const r = Math.max(width, back) * 1.15;
        look.set(0, 1, back * .45);
        eye.set(look.x + r * Math.sin(orbit.a) * Math.cos(orbit.b), look.y + r * Math.sin(orbit.b), look.z + r * Math.cos(orbit.a) * Math.cos(orbit.b));
      }
    }
    function draw(t) {
      cancelAnimationFrame(frame);
      goal();
      let k = 1;
      if (from && t) { from.start ??= t; k = Math.min(1, (t - from.start) / 700); }
      else if (from) k = 0;
      const ease = k * k * (3 - 2 * k);
      if (from) { now.lerpVectors(from.eye, eye, ease); aim.lerpVectors(from.look, look, ease); } else { now.copy(eye); aim.copy(look); }
      // your own seat would fill the picture when you sit in it
      const mine = h.seats.indexOf(seat);
      meshes.forEach(m => { m.setMatrixAt(mine, mode === 'seat' ? at.makeScale(0, 0, 0) : at.makeTranslation(seat.x, seat.y, seat.z)); m.instanceMatrix.needsUpdate = true; });
      camera.position.copy(now); camera.lookAt(aim);
      renderer.render(scene, camera);
      if (from && k < 1) frame = requestAnimationFrame(draw); else from = null;
    }
    function move(change) {
      const prev = h.seats.indexOf(seat);
      meshes.forEach(m => m.setMatrixAt(prev, at.makeTranslation(seat.x, seat.y, seat.z)));
      from = {eye: camera.position.clone(), look: aim.clone()};
      change(); paint();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) from = null;
      frame = requestAnimationFrame(draw);
    }
    function resize() {
      const w = canvas.clientWidth, ht = canvas.clientHeight;
      if (!w || !ht) return;
      renderer.setSize(w, ht, false);
      camera.aspect = w / ht;
      // a tall phone picture still shows a normal hall's full width
      camera.fov = w / ht < 1.4 ? 2 * deg(Math.atan(Math.tan(36 * Math.PI / 180) / (w / ht))) * .9 : 58;
      camera.updateProjectionMatrix();
      draw();
    }
    canvas.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY}; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / 200, dy = (e.clientY - drag.y) / 200;
      drag = {x: e.clientX, y: e.clientY};
      if (mode === 'seat') { yaw = Math.max(-1.4, Math.min(1.4, yaw - dx)); pitch = Math.max(-.7, Math.min(.7, pitch + dy)); }
      else { orbit.a -= dx; orbit.b = Math.max(.15, Math.min(1.45, orbit.b + dy)); }
      from = null; draw();
    });
    const watch = new ResizeObserver(resize);
    watch.observe(canvas);
    paint(); goal(); camera.position.copy(eye); aim.copy(look); resize();

    return {
      sit: s => move(() => { seat = s; yaw = pitch = 0; }),
      mode: m => move(() => { mode = m; yaw = pitch = 0; }),
      stop: () => { cancelAnimationFrame(frame); watch.disconnect(); renderer.dispose(); renderer.forceContextLoss(); }
    };
  }

  return {candidates, build, step, view};
})();
