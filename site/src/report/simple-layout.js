// AuditIA — mise en page de l'« Audit express » (1 page) et de l'« Audit complet » (4 pages), d'après les modèles WebbIA.
// Fonction PURE : elle calcule une liste de dessins en millimètres. simple-render.js les transforme en PDF ou en image d'aperçu :
// les deux sont donc identiques. Une page trop pleine est resserrée automatiquement, jamais coupée.
import { gainText } from '../audit/simple-audit.js';
import { OFFER } from '../settings/offer.js';
import { pdfSafe } from './report-pdf.js';

const W = 210, H = 297, M = 18, CW = W - 2 * M, PT = 0.3528, FOOT = 280.5;
const RAINBOW = ['#00B4E6', '#2563EB', '#7C3AED', '#B517C9', '#E91E9C', '#F5B921'];
const INK = '#14142B', GREY = '#6B7080', TXT = '#3F4354', CARD = '#F3EFFF', EDGE = '#D9C8FF', CYAN = '#EAF7FB', CYANE = '#A6DCEB', TRACK = '#ECE7F5', SUN = '#FFF7DD', SUNE = '#F0B90B', RED = '#D64545';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// measure(texte, taille, gras) → largeur en mm (fournie par le moteur PDF)
export function layoutSimple(kind, s, meta, brand, measure) {
  const custom = brand && brand.custom && brand.primary && !/^#5b35e5$/i.test(brand.primary);
  const P = custom ? brand.primary : '#8B1FD9', TITLE = custom ? brand.primary : '#9B00C8';
  const co = (brand && brand.company) || 'WebbIA', where = ((brand && brand.contact && brand.contact.address) || '').replace(/^.*\b\d{5}\s+/, '').split(',')[0].trim();
  const by = where && where.length < 40 ? `${co} — ${where}` : co, foot = where && where.length < 40 ? ` · ${where}` : '';
  const who = (brand && brand.signature && brand.signature.name) || '', mail = (brand && brand.contact && brand.contact.email) || '', phone = (brand && brand.contact && brand.contact.phone) || '';
  const date = (meta.auditDateLabel || '').toUpperCase();

  /* ---------- outils de dessin d'une page ; k : facteur de resserrement ---------- */
  function board(k) {
    const ops = [], g = v => v * k, z = v => v * k;
    const lh = (size, r = 1.36) => size * PT * r;
    const rect = (x, y, w, h, o = {}) => ops.push({ t: 'rect', x, y, w, h, ...o });
    const text = (str, x, y, o = {}) => ops.push({ t: 'text', s: pdfSafe(str), x, y, size: 10, color: INK, bold: false, align: 'left', ls: 0, ...o });
    const words = str => pdfSafe(str).split('**').flatMap((part, i) => part.split(/(\s+)/).filter(Boolean).map(w => ({ w, b: i % 2 === 1 })));
    // Paragraphe : **gras** accepté, ponctuation double jamais seule en début de ligne. y = haut du texte ; renvoie la hauteur.
    const rich = (str, x, y, w, { size = 9.6, color = INK, bold = false, align = 'left', r = 1.38, dry = false } = {}) => {
      const lines = [[]]; let cur = 0;
      const glue = []; for (const t of words(str)) { const last = glue[glue.length - 1]; if (/^\s+$/.test(t.w)) glue.push({ w: ' ', b: t.b }); else if (last && last.w === ' ' && /^[:;!?»]/.test(t.w) && glue[glue.length - 2]) { glue.pop(); const pr = glue[glue.length - 1]; pr.w += ' ' + t.w; } else if (last && last.w !== ' ' && last.b === t.b) last.w += t.w; else glue.push({ ...t }); }
      for (const t of glue) {
        const b = bold || t.b, tw = measure(t.w, size, b);
        if (t.w === ' ') { if (cur > 0) { lines[lines.length - 1].push({ s: ' ', b, tw }); cur += tw; } continue; }
        if (cur + tw > w && cur > 0) { lines.push([]); cur = 0; }
        lines[lines.length - 1].push({ s: t.w, b, tw }); cur += tw;
      }
      const L = lh(size, r);
      if (!dry) lines.forEach((ln, i) => {
        while (ln.length && ln[ln.length - 1].s === ' ') ln.pop();
        const total = ln.reduce((a, q) => a + q.tw, 0); let cx = align === 'center' ? x + (w - total) / 2 : x;
        const runs = []; for (const q of ln) { const p = runs[runs.length - 1]; if (p && p.b === q.b) { p.s += q.s; p.tw += q.tw; } else runs.push({ ...q }); }
        for (const q of runs) { text(q.s, cx, y + i * L + size * PT * 0.98, { size, color, bold: q.b }); cx += q.tw; }
      });
      return lines.length * L;
    };
    const tall = (str, w, o) => rich(str, 0, 0, w, { ...o, dry: true });
    const card = (x, y, w, h, fill = CARD, edge = EDGE) => rect(x, y, w, h, { fill, stroke: edge, sw: 0.25 });
    const logo = (x, y, w, h) => ops.push({ t: 'logo', x, y, w, h });
    return { ops, g, z, rect, text, rich, tall, card, logo, lh };
  }
  const fitPage = (draw, limit) => { let last; for (let k = 1; k > 0.7; k -= 0.03) { const b = board(k), end = draw(b); last = b.ops; if (end <= limit) break; } return last; };

  /* =====================  AUDIT COMPLET  ===================== */
  const PAGES = 4;
  const chrome = (b, n) => {
    b.logo(M, 14, 50, 14);
    b.text('AUDIT RÉALISÉ LE', W - M, 19.6, { size: 8.4, color: GREY, align: 'right', ls: 0.12 }); b.text(date, W - M, 23.4, { size: 8.4, color: '#4B4F60', bold: true, align: 'right', ls: 0.12 });
    RAINBOW.forEach((c, i) => b.rect(M + i * CW / 6, 33, CW / 6 + 0.05, 4.4, { fill: c }));
    b.rect(M, FOOT, CW, 0.25, { fill: EDGE }); b.text(co, M, FOOT + 5.4, { size: 8.4, bold: true }); if (foot) b.text(foot, M + measure(co, 8.4, true) + 1, FOOT + 5.4, { size: 8.4, color: GREY });
    b.text(`Audit de visibilité · ${n} / ${PAGES}`, W - M, FOOT + 5.4, { size: 8.4, color: GREY, align: 'right' });
  };
  const kicker = (b, str, y) => { b.text(str.toUpperCase(), M, y + 3.4, { size: b.z(9.8), bold: true, color: P }); return y + b.g(6); };
  const h1 = (b, str, y) => y + b.rich(str, M, y, CW, { size: b.z(23), bold: true, r: 1.12 }) + b.g(1.8);
  const lead = (b, str, y) => y + b.rich(str, M, y, CW, { size: b.z(10.8), color: GREY, r: 1.42 }) + b.g(3);
  const h2 = (b, str, y) => y + b.rich(str, M, y, CW, { size: b.z(14.6), bold: true, r: 1.2 }) + b.g(1.8);
  const box = (b, title, str, y, fill = CYAN, edge = CYANE) => { const s1 = b.z(10.6), s2 = b.z(9.8), w = CW - 8, h = b.g(3) + b.lh(s1) + b.g(0.8) + b.tall(str, w, { size: s2 }) + b.g(3); b.card(M, y, CW, h, fill, edge); b.rich(title, M + 4, y + b.g(3), w, { size: s1, bold: true }); b.rich(str, M + 4, y + b.g(3.8) + b.lh(s1), w, { size: s2 }); return y + h; };
  const bullets = (b, arr, x, y, w, size) => { arr.forEach(t => { b.ops.push({ t: 'dot', x: x + 1.6, y: y + size * PT * 0.68, r: 0.55, fill: INK }); y += b.rich(t, x + 4.6, y, w - 4.6, { size }) + b.g(0.35); }); return y; };

  const page1 = b => {
    chrome(b, 1); let y = 41.6;
    b.rect(M, y, CW, 8.6, { fill: INK }); b.text('AUDIT COMPLET', W / 2, y + 5.8, { size: 12.6, bold: true, color: '#FFFFFF', align: 'center', ls: 0.8 }); y += 10.6;
    y = kicker(b, 'Audit complet, en mots simples', y);
    y += b.rich(`${s.name} :`, M, y, CW, { size: b.z(19.6), bold: true, r: 1.13 }); y += b.rich('être trouvé et choisi par vos clients, expliqué simplement.', M, y, CW, { size: b.z(19.6), bold: true, color: TITLE, r: 1.13 }) + b.g(1.6);
    y = lead(b, 'On regarde votre fiche Google, vos avis et ce que les clients voient de vous sur internet, avec ce qu’il faut corriger en premier.', y);
    const cols = [['ENTREPRISE AUDITÉE', s.city ? `${s.name} — ${s.city}` : s.name], ['PRÉPARÉ PAR', by], ['CE QUE REGARDE CET AUDIT', 'Ce que tout le monde peut voir sur internet']], cw = CW / 3;
    const ch = b.g(8.4) + Math.max(...cols.map(c => b.tall(c[1], cw - 7, { size: b.z(10.2), r: 1.2 }))) + b.g(2);
    b.card(M, y, CW, ch); cols.forEach((c, i) => { if (i) b.rect(M + i * cw, y, 0.25, ch, { fill: EDGE }); b.text(c[0], M + i * cw + 4, y + b.g(5), { size: b.z(8.2), bold: true, color: P }); b.rich(c[1], M + i * cw + 4, y + b.g(7.2), cw - 7, { size: b.z(10.2), r: 1.2 }); }); y += ch + b.g(3.2);
    y = box(b, 'C’est quoi, la visibilité ?', `Quand quelqu’un cherche ${s.job.one} sur Google, près de chez lui, deux choses comptent : 1) est-ce qu’il vous trouve ? 2) est-ce qu’il vous choisit, vous, plutôt qu’un autre ? Ce document regarde ça point par point et donne une note sur 100.`, y) + b.g(3);
    y = h2(b, '1. En résumé', y);
    /* note + deux chiffres */
    const lw = 102, rx = M + lw + 4.4, rw = CW - lw - 4.4, fs = s.facts.slice(0, 2), fhs = fs.map(f => b.g(10.6) + b.tall(f[1], rw - 8, { size: b.z(9.4) }) + b.g(2.4)), rh = fhs.reduce((a, h) => a + h, 0) + Math.max(0, fs.length - 1) * 3;
    const clear = `**${s.label} :** ${s.lead.charAt(0).toLowerCase() + s.lead.slice(1)}`, lhh = b.g(26) + b.tall(clear, lw - 10, { size: b.z(10) }) + b.g(3), hh = Math.max(rh, lhh);
    b.rect(M, y, lw, hh, { fill: P }); b.text('VOTRE NOTE DE VISIBILITÉ', M + 5, y + b.g(6), { size: b.z(9.4), bold: true, color: '#FFFFFF', ls: 0.15 });
    const big = s.score == null ? '–' : String(s.score); b.text(big, M + 4.6, y + b.g(20.5), { size: b.z(42), bold: true, color: '#FFFFFF' }); b.text('/ 100', M + 7 + measure(big, b.z(42), true), y + b.g(20.5), { size: b.z(18), bold: true, color: '#FFFFFF' });
    b.rich(clear, M + 5, y + b.g(24.4), lw - 10, { size: b.z(10), color: '#FFFFFF' });
    let fy = y; const extra = fs.length ? (hh - rh) / fs.length : 0; fs.forEach((f, i) => { const h = fhs[i] + extra; b.card(rx, fy, rw, h); b.text(f[0], rx + 4, fy + b.g(8), { size: b.z(18), bold: true, color: P }); b.rich(f[1], rx + 4, fy + b.g(10.2), rw - 8, { size: b.z(9.4), color: TXT }); fy += h + 3; });
    y += hh + b.g(3);
    for (const [title, arr] of [['Ce qui va bien', s.good], ['Ce qui vous fait perdre des clients', s.lose]]) {
      if (!arr.length) continue;
      const sz = b.z(9.5), h = b.g(8.4) + arr.reduce((a, t) => a + b.tall(t, CW - 13.6, { size: sz }) + b.g(0.35), 0) + b.g(1.8);
      b.card(M, y, CW, h); b.rich(title, M + 4.6, y + b.g(2.4), CW - 9, { size: b.z(10.8), bold: true }); bullets(b, arr, M + 4.6, y + b.g(8), CW - 9, sz); y += h + b.g(2.8);
    }
    y += b.rich('Ce que regarde cet audit', M, y, CW, { size: b.z(10.8), bold: true });
    return y + b.rich(`On a pu vérifier ${s.measured} points sur ${s.total}${meta.auditDateLabel ? `, le ${meta.auditDateLabel}` : ''}. Ce qu’on n’a pas pu vérifier n’est jamais compté comme un défaut : il n’enlève pas de points.`, M, y, CW, { size: b.z(9.5) });
  };

  const noteBar = (b, n, y, color, round = 0) => {
    b.text(n.label, M, y + b.g(4), { size: b.z(10.2) }); b.rect(M + 56, y, 100, b.g(5), { fill: TRACK, r: round }); if (n.score > 0) b.rect(M + 56, y, Math.max(round ? b.g(5) : 1.2, n.score), b.g(5), { fill: color, r: round });
    b.text(String(n.score), W - M, y + b.g(4.2), { size: b.z(11), bold: true, align: 'right' }); return y + b.g(6.2);
  };
  const BAR = ['#8B1FD9', '#00B4E6', '#E91E9C', '#2563EB', '#B517C9', '#F5B921'], barColor = i => (i === 0 ? P : BAR[i % BAR.length]);
  const page2 = b => {
    chrome(b, 2); let y = 41.2;
    y = kicker(b, '2. Vos notes, expliquées simplement', y); y = h1(b, s.problem === 'ok' ? 'Une bonne base, à garder' : `Le vrai problème : ${s.problemTitle}`, y); y = lead(b, s.lead, y);
    y = h2(b, 'Vos notes (sur 100) : plus c’est haut, mieux c’est', y);
    s.notes.forEach((n, i) => { y = noteBar(b, n, y, barColor(i)); y += b.rich(n.text, M, y, CW, { size: b.z(9), color: TXT }) + b.g(2.4); });
    y += b.rich(s.unmeasured, M, y, CW, { size: b.z(9), color: TXT }) + b.g(3.4);
    y = box(b, 'Ce que ça veut dire, en clair', s.meaning, y) + b.g(3.4);
    y = h2(b, 'Vos concurrents autour de vous', y);
    const v = s.rivals;
    if (!v) return y + b.rich('La comparaison avec les commerces autour de vous n’a pas pu être faite cette fois. Elle n’enlève aucun point à votre note.', M, y, CW, { size: b.z(9.5), color: TXT });
    y += b.rich(v.intro, M, y, CW, { size: b.z(9.2), color: TXT }) + b.g(3);
    const row = b.g(9.6), h = b.g(9.4) + v.rows.length * row + b.g(12.4), max = Math.max(1, ...v.rows.map(r => r.reviews)), nice = [5, 10, 20, 40, 60, 100, 150, 200, 300, 500, 1000, 2000, 5000].find(t => t >= max) || max, bx = M + 63.5, bw = 86;
    b.card(M, y, CW, h, '#FFFFFF', '#CFC7E6'); b.text(`Graphique — ${v.title}`, M + 4, y + b.g(5.8), { size: b.z(10.6), bold: true, color: P }); let ry = y + b.g(9.4), ci = 0;
    v.rows.forEach(r => {
      let nm = r.name + (r.isSelf ? ' (vous)' : ''); while (measure(nm, b.z(9.2), r.isSelf) > 57 && nm.length > 8) nm = nm.replace(/…$/, '').slice(0, -1) + '…';
      b.text(nm, M + 4, ry + b.g(2.9), { size: b.z(9.2), bold: r.isSelf }); b.text(`Note des clients : ${r.rating != null ? String(r.rating).replace('.', ',') + ' / 5' : 'pas encore de note'}`, M + 4, ry + b.g(6.8), { size: b.z(8.4), color: GREY, bold: r.isSelf });
      const col = r.isSelf ? RED : [P, '#00B4E6', '#E91E9C'][ci++ % 3]; b.rect(bx, ry + b.g(0.6), bw, b.g(5.4), { fill: r.isSelf ? '#FDECEC' : TRACK }); b.rect(bx, ry + b.g(0.6), Math.max(1.6, r.reviews / nice * bw), b.g(5.4), { fill: col });
      b.text(`${r.reviews} avis`, W - M - 4, ry + b.g(4.6), { size: b.z(10.4), bold: true, color: r.isSelf ? RED : INK, align: 'right' }); ry += row;
    });
    [0, 0.5, 1].forEach(f => b.text(f === 1 ? `${nice} avis` : String(Math.round(nice * f * 10) / 10).replace('.', ','), bx + bw * f, ry + b.g(2.6), { size: b.z(8), color: GREY, align: f === 0 ? 'left' : f === 1 ? 'right' : 'center' }));
    b.rich(v.note, M + 4, ry + b.g(5.2), CW - 8, { size: b.z(9), color: TXT });
    return y + h;
  };

  const page3 = b => {
    chrome(b, 3); let y = 41.2;
    y = kicker(b, '3. Ce qu’il faut faire', y); y = h1(b, s.count ? `${s.countWord} chose${s.count > 1 ? 's' : ''} à faire pour être trouvé et choisi` : 'Rien d’urgent : garder ce qui marche', y);
    y = lead(b, s.count ? `${s.count > 1 ? `${s.countWord} actions simples` : 'Une action simple'}, dans le bon ordre : ${s.themes}.` : 'Aucun défaut relevé parmi les points mesurés. Voici comment garder l’avance.', y) + b.g(1);
    s.actions.forEach((a, i) => {
      const str = `**Aujourd’hui :** ${a.today} **À faire :** ${a.todo}${gainText(a.gain) ? ` **${gainText(a.gain)}**` : ''}`, sz = b.z(10), h = b.g(9.4) + b.tall(str, CW - 9.4, { size: sz, r: 1.45 }) + b.g(3);
      b.card(M, y, CW, h); b.rich(`${i + 1} · ${a.title}`, M + 4.7, y + b.g(3), CW - 9, { size: b.z(11), bold: true, color: P }); b.rich(str, M + 4.7, y + b.g(9.2), CW - 9.4, { size: sz, r: 1.45 }); y += h + b.g(2.8);
    });
    y = h2(b, 'Dans quel ordre ?', y + b.g(1));
    const w3 = (CW - 10) / 3, oh = b.g(15) + Math.max(...s.order.map(o => b.tall(o[1], w3 - 8, { size: b.z(9.6) })));
    s.order.forEach((o, i) => { const x = M + i * (w3 + 5); b.rect(x, y, w3, oh, { fill: ['#12A9D6', P, '#C218B8'][i], r: 2.4 }); b.text(o[0].toUpperCase(), x + w3 / 2, y + b.g(7.4), { size: b.z(10.2), bold: true, color: '#FFFFFF', align: 'center' }); b.rich(o[1], x + 4, y + b.g(10.6), w3 - 8, { size: b.z(9.6), color: '#FFFFFF', align: 'center' }); });
    y += oh + b.g(3.4); y += b.rich('À ne pas oublier', M, y, CW, { size: b.z(11.6), bold: true }) + b.g(0.4);
    return bullets(b, [`Ajoutez des photos de ${s.job.photos} sur votre fiche Google : ça donne confiance.`, 'Écrivez partout le même nom, la même adresse et le même téléphone : c’est comme ça que Google vous reconnaît.', 'N’achetez jamais de faux avis : seuls les avis de vrais clients comptent.'], M, y, CW, b.z(9.8));
  };

  const grid = (b, y, widths, rows, { head = null, firstTint = false } = {}) => {
    const all = head ? [head, ...rows] : rows;
    all.forEach((r, ri) => {
      const isH = head && ri === 0, sz = b.z(isH ? 8.6 : 9.6), hs = r.map((c, i) => b.tall(c, widths[i] - 6, { size: sz, bold: isH || (firstTint && i === 0) })), h = Math.max(...hs) + b.g(5.2); let x = M;
      r.forEach((c, i) => { b.card(x, y, widths[i], h, isH ? CARD : firstTint && i === 0 ? '#F9F7FF' : '#FFFFFF'); b.rich(c, x + 3, y + (h - hs[i]) / 2, widths[i] - 6, { size: sz, bold: isH || (firstTint && i === 0), color: isH || (firstTint && i === 0) ? P : INK }); x += widths[i]; }); y += h;
    });
    return y;
  };
  const contact = [who || co, by !== (who || co) ? by : '', mail, phone].filter(Boolean).join(' — ');
  const page4 = b => {
    chrome(b, 4); let y = 41.2; const N = s.count, acts = N > 1 ? `les ${s.countLow} actions` : 'les actions';
    y = kicker(b, '4. La suite, étape par étape', y); y = h1(b, 'On corrige, puis on vérifie le résultat', y); y = lead(b, `On met en place ${acts}, puis on refait le même contrôle pour voir si votre note a monté.`, y);
    y = h2(b, 'Ce qui va se passer', y);
    y = grid(b, y, [32, CW - 32], [['ÉTAPE 1', `On met en place ${acts} de ce document${s.themes ? ` : ${s.themes}` : ''}.`], ['ÉTAPE 2', 'On refait le même audit après les corrections, pour voir de combien votre note a monté.']], { firstTint: true }) + b.g(3.6);
    y = h2(b, 'Comment on saura si ça marche', y);
    y = grid(b, y, [36, 68, CW - 104], [['Votre note sur 100', 'On refait le même audit après les corrections', 'Voir si vous progressez vraiment'], ['Vos avis clients', 'Le nombre d’avis et votre note en étoiles', 'Donner confiance et être choisi'], ['Votre fiche Google', 'Adresse, horaires et services bien remplis', 'Être trouvé et appelé facilement'], ['Votre site internet', 'Le nombre de visites et d’appels reçus', 'Transformer les visites en clients qui appellent']], { head: ['CE QU’ON REGARDE', 'COMMENT ON LE VÉRIFIE', 'À QUOI ÇA SERT'] }) + b.g(3.6);
    if (OFFER.enabled) {
      y = h2(b, `Ce que ${co} vous propose`, y);
      const of = [['Ce rapport complet', 'Payant', 'Audit complet, en mots simples'], [N > 1 ? `La mise en place des ${s.countLow} actions` : 'La mise en place', OFFER.visibility.price, 'Une seule fois'], ['Le suivi, mois après mois', OFFER.followUp.price, 'Sans engagement']], w3 = (CW - 8) / 3, th = Math.max(...of.map(o => b.tall(o[0], w3 - 8, { size: b.z(9.6) }))), h = b.g(3) + th + b.g(18);
      of.forEach((o, i) => { const x = M + i * (w3 + 4); b.card(x, y, w3, h); b.rich(o[0], x + 4, y + b.g(2.8), w3 - 8, { size: b.z(9.6), color: TXT, align: 'center' }); b.text(o[1], x + w3 / 2, y + b.g(10) + th, { size: b.z(16), bold: true, color: P, align: 'center' }); b.text(o[2], x + w3 / 2, y + b.g(16.2) + th, { size: b.z(9.4), color: TXT, align: 'center' }); }); y += h + b.g(3.4);
    }
    y = box(b, 'En résumé', s.recap, y) + b.g(2.8);
    y += b.rich(`**Contact :** ${contact}`, M, y, CW, { size: b.z(10.4) }) + b.g(2.4); if (mail) b.ops.push({ t: 'link', x: M, y: y - b.g(8), w: CW, h: b.g(7), url: 'mailto:' + mail });
    return y + b.rich(`Audit fait à partir de ce que tout le monde peut voir sur internet (Google, registre officiel des entreprises)${meta.auditDateLabel ? `, le ${meta.auditDateLabel}` : ''}. Les montées de note indiquées sont des estimations : elles ne garantissent pas un résultat.`, M, y, CW, { size: b.z(8.4), color: GREY });
  };

  /* =====================  AUDIT EXPRESS  ===================== */
  const X = 16, XW = W - 2 * X;
  const express = b => {
    b.logo(X, 7, 34, 8.6); b.text('AUDIT RÉALISÉ LE', W - X, 8.6, { size: 8.8, color: GREY, align: 'right', ls: 0.25 }); b.text(date, W - X, 13.2, { size: 9.6, bold: true, color: '#3B3F55', align: 'right', ls: 0.25 });
    b.ops.push({ t: 'grad', x: X, y: 17, w: XW, h: 3, colors: ['#00B4E6', '#2358E6', '#9812D6', '#C808C2', '#E2379C', '#FD9922'] });
    b.text('AUDIT GOOGLE EXPRESS', X, 26.4, { size: 9.6, bold: true, color: P, ls: 0.5 }); b.rect(W - X - 42, 21.8, 42, 7.2, { fill: '#D81B60', r: 1.6 }); b.text('AUDIT GRATUIT', W - X - 21, 26.6, { size: 9.8, bold: true, color: '#FFFFFF', align: 'center', ls: 0.4 });
    let y = 30.6; const S = b.z(9.2), g = b.g;
    y += b.rich(`${s.name} :`, X, y, XW, { size: b.z(16.4), bold: true, r: 1.12 }); y += b.rich(s.headline, X, y, XW, { size: b.z(16.4), bold: true, color: TITLE, r: 1.12 }) + g(0.8);
    const top = s.actions.slice(0, 3), n = top.length;
    y += b.rich(n ? `${['', 'Une chose simple', 'Deux choses simples', 'Trois choses simples'][n]} à faire pour transformer les recherches sur Google en clients${s.city ? `, à ${s.city}` : ''}.` : 'Ce qui marche, et comment le garder.', X, y, XW, { size: b.z(9.6), color: GREY }) + g(1.2);
    const strip = (str, fill, edge, bar) => { const w = XW - 8, h = b.tall(str, w, { size: S }) + g(3.4); b.card(X, y, XW, h, fill, edge); if (bar) b.rect(X, y, 1.1, h, { fill: bar }); b.rich(str, X + 4.4, y + g(1.5), w, { size: S }); y += h + g(1.8); };
    strip(`**C’est quoi la visibilité ?** Quand quelqu’un cherche ${s.job.one} sur Google, est-ce qu’il vous trouve, et est-ce qu’il vous choisit ? Ce document note ça sur 100.`, CYAN, CYANE);
    const w = [66, 52, XW - 118], id = [s.city ? `${s.name} — ${s.city}` : s.name, [s.category, s.address].filter(Boolean).join(', '), s.phone ? `Tél. ${s.phone}` : ''].filter(Boolean), ih = id.reduce((a, t) => a + b.tall(t, w[0] - 7, { size: b.z(9.6), r: 1.24 }), 0), h0 = Math.max(g(22), g(8.6) + ih + g(2));
    b.card(X, y, XW, h0); [w[0], w[0] + w[1]].forEach(dx => b.rect(X + dx, y, 0.25, h0, { fill: EDGE }));
    ['ENTREPRISE AUDITÉE', 'PRÉPARÉ PAR', 'VOTRE NOTE DE VISIBILITÉ'].forEach((t, i) => b.text(t, X + 4 + [0, w[0], w[0] + w[1]][i], y + g(4.6), { size: b.z(8.2), bold: true, color: P, ls: 0.2 }));
    let iy = y + g(7); id.forEach(t => { iy += b.rich(t, X + 4, iy, w[0] - 7, { size: b.z(9.6), r: 1.24 }); }); b.rich(by, X + w[0] + 4, y + g(7), w[1] - 7, { size: b.z(9.6), r: 1.24 });
    b.text(s.score == null ? 'À compléter' : `${s.score}/100`, X + w[0] + w[1] + 4, y + g(14.6), { size: b.z(s.score == null ? 14 : 24), bold: true, color: P }); b.text(s.label, X + w[0] + w[1] + 4, y + g(19.4), { size: b.z(9.4), bold: true, color: { ok: '#15803D', mid: '#B45309', bad: '#B91C1C' }[s.tone] || GREY }); y += h0 + g(1.6);
    y += b.rich(`**En clair :** ${s.lead.charAt(0).toLowerCase() + s.lead.slice(1)}`, X, y, XW, { size: S }) + g(1.6);
    if (top[0]) strip(`**${s.problem === 'ok' ? 'À améliorer' : 'Le plus important'} :** ${top[0].today}`, SUN, SUNE, SUNE);
    const cap2 = t => { b.text(t.toUpperCase(), X, y + g(4), { size: b.z(11.2), bold: true, ls: 0.2 }); y += g(6.4); };
    cap2('Vos notes, expliquées simplement (sur 100)');
    s.notes.slice(0, 5).forEach((nt, i) => { b.text(nt.label, X, y + g(3.4), { size: b.z(9.6) }); b.rect(X + 62, y + g(0.4), 96, g(3.4), { fill: TRACK, r: g(1.7) }); if (nt.score > 0) b.rect(X + 62, y + g(0.4), Math.max(g(3.4), 0.96 * nt.score), g(3.4), { fill: i === 0 ? P : ['#C400C8', '#2563EB', '#00B4E6', '#E91E9C'][(i - 1) % 4], r: g(1.7) }); b.text(String(nt.score), W - X, y + g(3.6), { size: b.z(11), bold: true, align: 'right' }); y += g(4.8); y += b.rich(nt.text, X, y, XW, { size: b.z(8.9), color: TXT }) + g(1.3); });
    const v = s.rivals;
    if (v) {
      cap2(v.head); const rows = v.rows.slice(0, 3).some(r => r.isSelf) ? v.rows.slice(0, 3) : [...v.rows.slice(0, 2), v.rows.find(r => r.isSelf)], max = Math.max(1, ...rows.map(r => r.reviews));
      rows.forEach((r, i) => { let nm = r.name + (r.isSelf ? ' (vous)' : ''); while (measure(nm, b.z(8.8), r.isSelf) > 58 && nm.length > 8) nm = nm.replace(/…$/, '').slice(0, -1) + '…'; b.text(nm, X, y + g(3.1), { size: b.z(8.8), bold: r.isSelf }); const bw = Math.max(1, r.reviews / max * 92); b.rect(X + 62, y + g(0.3), bw, g(3.6), { fill: r.isSelf ? P : i % 2 ? '#2563EB' : '#00B4E6' }); b.text(`${r.reviews} avis`, X + 64 + bw, y + g(3.1), { size: b.z(8.8), bold: true }); y += g(5); });
      y += g(0.6); y += b.rich(v.note, X, y, XW, { size: S }) + g(1.4);
    }
    if (s.boxes.length) { cap2('Ce qui fonctionne déjà'); const bw = XW / s.boxes.length, h = g(8.6) + Math.max(...s.boxes.map(t => b.tall(t[1], bw - 8, { size: S }))) + g(1.6); s.boxes.forEach((t, i) => { b.card(X + i * bw, y, bw, h, '#FFFFFF', '#CFCBEA'); b.rich(t[0], X + i * bw + 4, y + g(2), bw - 8, { size: b.z(10.4), bold: true }); b.rich(t[1], X + i * bw + 4, y + g(7.4), bw - 8, { size: S, color: TXT }); }); y += h + g(1.8); }
    if (n) {
      const its = top.map((a, i) => `**${i + 1} · ${a.title}** — ${a.short}. ${gainText(a.gain)}`); if (s.photos != null && s.photos < 10 && !top.some(a => a.id === 'google')) its.push(`Pensez aussi à ajouter des photos récentes sur votre fiche Google : il n’y en a que ${s.photos} aujourd’hui.`);
      const h = g(8) + its.reduce((a, t) => a + b.tall(t, XW - 9, { size: S, r: 1.3 }) + g(0.9), 0) + g(1); b.card(X, y, XW, h, SUN, SUNE); b.rect(X, y, 1.1, h, { fill: SUNE }); b.text(`${n} chose${n > 1 ? 's' : ''} à faire en premier`.toUpperCase(), X + 5, y + g(5), { size: b.z(11), bold: true, ls: 0.2 }); let ty = y + g(7.4); its.forEach(t => { ty += b.rich(t, X + 5, ty, XW - 9, { size: S, r: 1.3 }) + g(0.9); }); y += h + g(1.6);
    }
    const fw = 107, ft = `**Ce rapport : gratuit.** Mise en place : ${OFFER.visibility.price}, une seule fois. Suivi chaque mois : ${OFFER.followUp.price}. Sans engagement. **Je m’occupe de tout mettre en place pour vous.**`, fh = Math.max(g(9) + b.tall(ft, fw - 9, { size: S }) + g(2.4), g(25));
    b.rect(X, y, XW, fh, { fill: '#17122B' }); b.rect(X + fw, y, 0.25, fh, { fill: '#4A4466' }); b.text('POUR ALLER PLUS LOIN', X + 4.6, y + g(5.4), { size: b.z(10.8), bold: true, color: '#FFFFFF', ls: 0.2 }); b.rich(ft, X + 4.6, y + g(8.2), fw - 9, { size: S, color: '#E8E4F5' });
    b.text(OFFER.visibility.price, X + fw + 4.6, y + g(9.6), { size: b.z(20), bold: true, color: '#FFFFFF' }); b.rich(`**${who || co}**${who ? ` — ${by}` : ''}`, X + fw + 4.6, y + g(12.4), XW - fw - 8, { size: b.z(9.2), color: '#FFFFFF' }); b.text(mail || phone, X + fw + 4.6, y + g(21.6), { size: b.z(9.2), color: '#D9D3F0' }); if (mail) b.ops.push({ t: 'link', x: X + fw, y: y + g(17), w: XW - fw, h: g(7), url: 'mailto:' + mail }); y += fh + g(1.4);
    return y + b.rich(`Analyse faite à partir des informations publiques (Google, registre officiel des entreprises)${meta.auditDateLabel ? ` au ${meta.auditDateLabel}` : ''}. Ce qu’on n’a pas pu vérifier n’est jamais compté comme un défaut. Les montées de note sont des estimations.`, X, y, XW, { size: b.z(8), color: GREY });
  };

  const pages = kind === 'express' ? [fitPage(express, 291)] : [page1, page2, page3, page4].map(f => fitPage(f, FOOT - 2));
  return { pages, w: W, h: H, title: `${kind === 'express' ? 'Audit express' : 'Audit complet'} - ${pdfSafe(s.name)}` };
}
