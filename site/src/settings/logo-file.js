// AuditIA — prépare un logo choisi par l'utilisateur : réduit, sans métadonnées, au format accepté par le PDF (PNG, sinon JPEG).
import { safeLogo } from './brand.js';
const MAX_SIDE = 640;

export async function logoFromFile(file) {
  if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Choisissez une image PNG, JPEG ou WebP.');
  if (file.size > 15 * 1048576) throw new Error('Image trop lourde : 15 Mo au maximum.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Error('Cette image est illisible. Essayez-en une autre.'); });
    let side = MAX_SIDE;
    for (let i = 0; i < 4; i++, side = Math.round(side * 0.7)) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cv.width, cv.height);
      const png = safeLogo(cv.toDataURL('image/png')); if (png) return png;
      g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, cv.width, cv.height);
      const jpg = safeLogo(cv.toDataURL('image/jpeg', 0.88)); if (jpg) return jpg;
    }
    throw new Error('Impossible d’alléger cette image. Essayez-en une plus simple.');
  } finally { URL.revokeObjectURL(url); }
}
