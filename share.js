// The ticket picture sent to friends: the film, the chosen times, drawn on a canvas in this browser.
'use strict';

window.TicketCard = (() => {
  const W = 1080, PAD = 72, ROW = 156, MAX = 8;
  const FONT = "'IBM Plex Sans Arabic', system-ui, sans-serif";
  const BG = '#141416', CARD = '#1E1E21', TEXT = '#F2F2F3', MUTE = '#A5A5AD', RED = '#F61B55';

  const image = src => new Promise(ok => {
    if (!src) return ok(null);
    const i = new Image();
    i.onload = () => ok(i); i.onerror = () => ok(null);
    i.src = src;
  });

  // rows: [{time, day, place, price}], already sorted. more: the line shown when rows are left out.
  async function draw({title, poster, rows, more, rtl, brand, address, hint = '', max = MAX}) {
    await Promise.all([400, 600].map(w => document.fonts?.load(`${w} 40px 'IBM Plex Sans Arabic'`, title + 'أ').catch(() => {})));
    const art = await image(poster);
    const shown = rows.slice(0, max), extra = rows.length - shown.length;
    const head = 484, list = shown.length * ROW + (extra ? 70 : 0), H = head + list + 190;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.direction = rtl ? 'rtl' : 'ltr';
    // everything is placed from the reading side: left in English, right in Arabic
    const at = v => rtl ? W - v : v;
    const box = (v, w) => rtl ? W - v - w : v;
    const text = (s, v, y, size, color, weight = 400, width = W - 2 * PAD, end = false) => {
      x.font = `${weight} ${size}px ${FONT}`;
      x.fillStyle = color;
      x.textAlign = end ? 'end' : 'start';
      let out = String(s);
      if (x.measureText(out).width > width) {
        while (out.length > 1 && x.measureText(out + '…').width > width) out = out.slice(0, -1);
        out += '…';
      }
      x.fillText(out, at(v), y);
    };

    x.fillStyle = BG; x.fillRect(0, 0, W, H);
    x.fillStyle = CARD; x.beginPath(); x.roundRect(32, 32, W - 64, H - 64, 40); x.fill();

    const pw = 240, ph = 360;
    if (art) {
      x.save(); x.beginPath(); x.roundRect(box(PAD, pw), PAD + 8, pw, ph, 20); x.clip();
      const scale = Math.max(pw / art.width, ph / art.height), w = art.width * scale, h = art.height * scale;
      x.drawImage(art, box(PAD, pw) + (pw - w) / 2, PAD + 8 + (ph - h) / 2, w, h);
      x.restore();
    }
    const left = art ? PAD + pw + 40 : PAD, room = W - left - PAD;
    // the title on up to three lines
    x.font = `600 68px ${FONT}`;
    const lines = [''];
    for (const word of title.split(/\s+/)) {
      const next = (lines[lines.length - 1] + ' ' + word).trim();
      if (x.measureText(next).width <= room || !lines[lines.length - 1]) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    lines.slice(0, 3).forEach((line, i, a) => text(line, left, PAD + 8 + ph - 16 - (a.length - 1 - i) * 82, 68, TEXT, 600, room));

    // the tear line, with a bite out of each edge
    const tear = head - 4;
    x.fillStyle = BG;
    for (const cx of [32, W - 32]) { x.beginPath(); x.arc(cx, tear, 28, 0, Math.PI * 2); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 4; x.setLineDash([4, 16]);
    x.beginPath(); x.moveTo(76, tear); x.lineTo(W - 76, tear); x.stroke(); x.setLineDash([]);

    // where each row landed, so a PDF can put a link over it
    const links = [];
    let y = head + 24;
    for (const row of shown) {
      text(row.time, PAD, y + 82, 56, RED, 600, 290);
      text(row.day, PAD + 310, y + 56, 34, TEXT, 600, W - 2 * PAD - 310);
      text(row.place, PAD + 310, y + 104, 30, MUTE, 400, W - 2 * PAD - 310 - (row.price ? 190 : 0));
      if (row.price) text(row.price, W - PAD, y + 104, 30, MUTE, 400, 180, true);
      links.push({url: row.url, x: PAD - 16, y: y - 4, w: W - 2 * PAD + 32, h: ROW - 8});
      y += ROW;
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(PAD, y - 12, W - 2 * PAD, 2);
    }
    if (extra) text(more.replace('{n}', extra), PAD, y + 40, 32, MUTE);
    text(brand, PAD, H - 112, 34, TEXT, 600);
    if (hint) text(hint, W - PAD, H - 112, 30, RED, 600, 460, true);
    // a web address reads left to right in both languages
    x.direction = 'ltr'; x.font = `400 26px ${FONT}`; x.fillStyle = MUTE; x.textAlign = rtl ? 'right' : 'left';
    x.fillText(address, at(PAD), H - 68);
    c.links = links;
    return c;
  }

  // A one-page PDF: the ticket as a picture, with a tappable area over each time.
  function pdf(canvas) {
    const jpeg = atob(canvas.toDataURL('image/jpeg', .92).split(',')[1]);
    const k = .5, w = canvas.width * k, h = canvas.height * k;
    const links = canvas.links.filter(l => /^https:\/\//.test(l.url));
    const safe = u => encodeURI(decodeURI(u)).replace(/[()\\]/g, ch => '%' + ch.charCodeAt(0).toString(16));
    const draw = `q ${w} 0 0 ${h} 0 0 cm /T Do Q`;
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /T 4 0 R >> >> /Contents 5 0 R /Annots [${links.map((l, i) => `${6 + i} 0 R`).join(' ')}] >>`,
      `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n${jpeg}\nendstream`,
      `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`,
      ...links.map(l => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.x * k} ${h - (l.y + l.h) * k} ${(l.x + l.w) * k} ${h - l.y * k}] /A << /S /URI /URI (${safe(l.url)}) >> >>`)];
    let out = '%PDF-1.4\n';
    const offsets = objects.map((body, i) => { const at = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
    const table = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`;
    return new Blob([Uint8Array.from(out, ch => ch.charCodeAt(0))], {type: 'application/pdf'});
  }

  return {draw, pdf};
})();
