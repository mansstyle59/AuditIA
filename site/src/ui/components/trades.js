// AuditIA — métiers : couleur de store et pictogramme de chaque type de commerce (affichage uniquement).
// Le métier est déduit de la catégorie et du nom ; sans indice, c'est une boutique générique.
const T = {
  boulangerie: { color: '#C2620E', tint: '#FDEBD6', glyph: '<path d="M4 14.5C3 10 7 6 12 6s9 4 8 8.5c-.3 1.5-1.3 2.5-3 2.500H7c-1.7 0-2.7-1-3-2.500Z"/><path d="M9 9.500l1.5 3M13 8.800l1.5 3"/>' },
  restaurant: { color: '#D43A2F', tint: '#FDE3DF', glyph: '<path d="M8 3v7M5 3v4a3 3 0 0 0 6 0V3M8 10v11M17 3v18M17 3c2.6 1.8 3.5 4.5 3.5 8H17"/>' },
  coiffure: { color: '#CF2E6E', tint: '#FCE1EC', glyph: '<circle cx="6" cy="6.5" r="2.7"/><circle cx="6" cy="17.5" r="2.7"/><path d="M8.2 8.2 20 19M8.2 15.8 20 5"/>' },
  bijouterie: { color: '#7A3FE0', tint: '#EFE6FD', glyph: '<path d="M7 4h10l4 5.500L12 21 3 9.500Z"/><path d="M3 9.500h18M9 9.5 12 21l3-11.500L12 4Z"/>' },
  fleuriste: { color: '#1F8A4C', tint: '#DFF3E6', glyph: '<circle cx="12" cy="8" r="2.2"/><path d="M12 5.800a2.6 2.6 0 1 1 2.2 3.4 2.6 2.6 0 1 1-4.4 0A2.6 2.6 0 1 1 12 5.800Z"/><path d="M12 11.500V21M12 18c0-3 2-4.5 5-4.5 0 3-2 4.5-5 4.500Z"/>' },
  garage: { color: '#1F5FD6', tint: '#DFE9FD', glyph: '<path d="M4 12.5 6 7h12l2 5.500M3 12.500h18V18h-3.500v-1.500h-11V18H3Z"/><path d="M6.8 14.500h.01M17.2 14.500h.01"/>' },
  artisan: { color: '#0B7F78', tint: '#D9F2EF', glyph: '<path d="M20 7.500a4.5 4.5 0 0 1-6 4.200L7.5 18.300a2.1 2.1 0 0 1-3-3L11 8.800A4.5 4.5 0 0 1 16.5 3.200L14 5.700l.6 2.6 2.6.6L19.7 6.300c.2.4.3.8.3 1.200Z"/>' },
  immobilier: { color: '#3F5BD9', tint: '#E2E7FC', glyph: '<path d="M4 11 12 4l8 7v9h-5.500v-5.500h-5V20H4Z"/>' },
  mode: { color: '#A92FB8', tint: '#F8E3FA', glyph: '<path d="M8.5 4c.7 1.5 2 2.2 3.5 2.200S14.8 5.5 15.5 4L21 7.500l-2 4-2-1V20H7v-9.500l-2 1-2-4Z"/>' },
  sante: { color: '#12803F', tint: '#DDF4E5', glyph: '<path d="M9.5 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500Z"/>' },
  hotel: { color: '#96610A', tint: '#FAEFD3', glyph: '<path d="M3 19V6M3 15h18v4M21 15v-2.500a3 3 0 0 0-3-3h-7V15"/><circle cx="7" cy="11.5" r="1.8"/>' },
  boutique: { color: '#5B35E5', tint: '#EAE5FD', glyph: '<path d="M6 8h12l1.2 12H4.800Z"/><path d="M9 10.500V7a3 3 0 0 1 6 0v3.5"/>' },
};
const RULES = [
  ['bijouterie', /bijou|joaill|montre|horlog/],
  ['fleuriste', /fleur|floral|pepinier/],
  ['boulangerie', /boulang|patiss|viennois|chocolat/],
  ['coiffure', /beaut|bien-etre|coiff|hair|estheti|ongler|barbier|barber|salon(?! de the)|spa\b|massage/],
  ['garage', /\bauto|voiture|garage|mecani|\bmoto|carross|pneu|controle technique/],
  ['sante', /pharmac|medic|dentist|opti(que|cien)|\bsante|kine|veterin|infirm|osteo/],
  ['hotel', /hotel|\bgite|chambre d|camping|heberge/],
  ['restaurant', /restaura|\bcafe|\bbar\b|brasserie|traiteur|aliment|pizz|burger|snack|bistro|epicer|boucher|caviste|salon de the|food/],
  ['artisan', /artisan|travaux|renov|plomb|chauffag|electric|menuis|macon|peint|couvr|toitur|jardin|paysag|outil|construc|multiserv|serrur|climatis|facad/],
  ['immobilier', /immobil|habitat|\bmaison|logement|notaire|assuranc/],
  ['mode', /vetement|\bmode\b|textile|chauss|pret-a-porter|friperie/],
];
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// La catégorie enregistrée est plus fiable que le nom : elle passe en premier.
export function tradeId(name, category = '') {
  for (const text of [plain(category), plain(name)]) {
    const hit = text && RULES.find(([, re]) => re.test(text));
    if (hit) return hit[0];
  }
  return 'boutique';
}
export const trade = id => T[id] || T.boutique;
