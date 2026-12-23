// AuditIA — transforme les pages calculées par simple-layout.js en PDF (jsPDF) ou en images nettes pour l'aperçu (SVG).
import { layoutSimple } from './simple-layout.js';
import { logoFormat } from '../settings/brand.js';
import { escHtml as e } from '../core/utils.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const PT = 0.3528;
// logo : { url (data:image/…), w, h } en pixels, ou null → le nom de l'entreprise est écrit à la place
const place = (o, logo) => { const r = Math.min(o.w / logo.w, o.h / logo.h); return { x: o.x, y: o.y + (o.h - logo.h * r) / 2, w: logo.w * r, h: logo.h * r }; };
const steps = o => { const n = 90, c = o.colors.map(rgb), out = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * (c.length - 1), a = Math.min(c.length - 2, Math.floor(t)), f = t - a; out.push(c[a].map((v, j) => Math.round(v + (c[a + 1][j] - v) * f))); } return out; };

/* Largeurs exactes d'Helvetica : la table de jsPDF est arrondie (0,55 au lieu de 0,556), ce qui grignotait les espaces en fin de ligne.
   On retient la vraie largeur la plus proche. */
const REAL = [0.191, 0.222, 0.238, 0.278, 0.333, 0.35, 0.365, 0.389, 0.4, 0.5, 0.556, 0.584, 0.611, 0.667, 0.722, 0.737, 0.778, 0.833, 0.889, 0.944, 1];
const widths = pdf => {
  const memo = new Map();
  return (str, size, bold) => {
    let t = 0;
    for (const c of str) {
      const k = (bold ? 'b' : 'n') + c;
      if (!memo.has(k)) { pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(100); const w = pdf.getTextWidth(c) / 100 / PT; memo.set(k, c === 'œ' ? 0.944 : c === 'Œ' ? 1 : c === '€' ? 0.556 : REAL.reduce((x, y) => (Math.abs(y - w) < Math.abs(x - w) ? y : x))); }
      t += memo.get(k);
    }
    return t * size * PT;
  };
};

export function makeSimple(JsPDF, kind, model) {
  const m = new JsPDF({ unit: 'mm', format: 'a4' });
  const measure = widths(m);
  return layoutSimple(kind, model.simple, model.meta, model.brand, measure);
}

export function simplePdf(JsPDF, kind, model, logo = null) {
  const doc = makeSimple(JsPDF, kind, model), co = (model.brand && model.brand.company) || 'WebbIA';
  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  pdf.setProperties({ title: doc.title, author: co, creator: 'AuditIA', subject: 'Audit de visibilité' });
  const wide = widths(pdf);
  doc.pages.forEach((ops, i) => {
    if (i) pdf.addPage();
    for (const o of ops) {
      if (o.t === 'rect') {
        const mode = o.fill && o.stroke ? 'FD' : o.fill ? 'F' : 'S';
        if (o.fill) pdf.setFillColor(...rgb(o.fill)); if (o.stroke) { pdf.setDrawColor(...rgb(o.stroke)); pdf.setLineWidth(o.sw || 0.25); }
        if (o.r) { const r = Math.min(o.r, o.w / 2, o.h / 2); pdf.roundedRect(o.x, o.y, o.w, o.h, r, r, mode); } else pdf.rect(o.x, o.y, o.w, o.h, mode);
      } else if (o.t === 'text') {
        const w = wide(o.s, o.size, o.bold) + o.ls * Math.max(0, o.s.length - 1), x = o.align === 'right' ? o.x - w : o.align === 'center' ? o.x - w / 2 : o.x;
        pdf.setFont('helvetica', o.bold ? 'bold' : 'normal'); pdf.setFontSize(o.size); pdf.setTextColor(...rgb(o.color));
        pdf.text(o.s, x, o.y, o.ls ? { charSpace: o.ls } : {});
      } else if (o.t === 'dot') { pdf.setFillColor(...rgb(o.fill)); pdf.circle(o.x, o.y, o.r, 'F'); }
      else if (o.t === 'grad') { const c = steps(o), w = o.w / c.length; c.forEach((k, j) => { pdf.setFillColor(...k); pdf.rect(o.x + j * w, o.y, w + (j < c.length - 1 ? 0.1 : 0), o.h, 'F'); }); }
      else if (o.t === 'link') pdf.link(o.x, o.y, o.w, o.h, { url: o.url });
      else if (o.t === 'logo') {
        if (logo) { const p = place(o, logo); pdf.addImage(logo.url, logoFormat(logo.url), p.x, p.y, p.w, p.h, 'logo', 'FAST'); }
        else { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(20); pdf.setTextColor(20, 20, 43); pdf.text(co, o.x, o.y + o.h * 0.68); }
      }
    }
  });
  return pdf;
}

export function simpleSvgPages(JsPDF, kind, model, logo = null) {
  const doc = makeSimple(JsPDF, kind, model), co = (model.brand && model.brand.company) || 'WebbIA', f = n => Math.round(n * 100) / 100;
  return doc.pages.map((ops, i) => `<svg class="rp-a4" viewBox="0 0 ${doc.w} ${doc.h}" role="img" aria-label="${e(doc.title)}, page ${i + 1} sur ${doc.pages.length}" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif"><rect width="${doc.w}" height="${doc.h}" fill="#fff"/>${ops.map(o => {
    if (o.t === 'rect') return `<rect x="${f(o.x)}" y="${f(o.y)}" width="${f(o.w)}" height="${f(o.h)}"${o.r ? ` rx="${f(Math.min(o.r, o.w / 2, o.h / 2))}"` : ''} fill="${o.fill || 'none'}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 0.25}"` : ''}/>`;
    if (o.t === 'text') return `<text xml:space="preserve" x="${f(o.x)}" y="${f(o.y)}" font-size="${f(o.size * PT)}" fill="${o.color}"${o.bold ? ' font-weight="700"' : ''}${o.align === 'right' ? ' text-anchor="end"' : o.align === 'center' ? ' text-anchor="middle"' : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${e(o.s)}</text>`;
    if (o.t === 'dot') return `<circle cx="${f(o.x)}" cy="${f(o.y)}" r="${o.r}" fill="${o.fill}"/>`;
    if (o.t === 'grad') { const c = steps(o), w = o.w / c.length; return c.map((k, j) => `<rect x="${f(o.x + j * w)}" y="${o.y}" width="${f(w + 0.1)}" height="${o.h}" fill="rgb(${k.join(',')})"/>`).join(''); }
    if (o.t === 'logo') { if (!logo) return `<text x="${o.x}" y="${f(o.y + o.h * 0.68)}" font-size="7" font-weight="700" fill="#14142B">${e(co)}</text>`; const p = place(o, logo); return `<image href="${e(logo.url)}" x="${f(p.x)}" y="${f(p.y)}" width="${f(p.w)}" height="${f(p.h)}"/>`; }
    return '';
  }).join('')}</svg>`);
}

/* Logo du document : celui des réglages, sinon le logo WebbIA, sinon le nom de l'entreprise écrit en toutes lettres. */
const WEBBIA = new URL('../../assets/webbia-logo.png', import.meta.url).href;
const sized = url => new Promise(res => { const im = new Image(); im.onload = () => res({ url, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res(null); im.src = url; });
export async function documentLogo(brand) {
  if (brand && brand.logo) { const l = await sized(brand.logo); if (l && l.w) return l; }
  if (brand && brand.company && !/webb\s?ia/i.test(brand.company)) return null;
  try {
    const b = await (await fetch(WEBBIA)).blob();
    return sized(await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); }));
  } catch (err) { return null; }
}
