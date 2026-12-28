// Écrit l'accueil public dans site/index.html, pour qu'il soit lisible sans attendre JavaScript (visiteurs, Google, IA).
// « node tools/accueil.mjs » met la page à jour ; « --check » vérifie seulement qu'elle l'est.
import fs from 'node:fs';
import { authScreen } from '../site/src/ui/screens/auth.js';

const file = new URL('../site/index.html', import.meta.url);
const page = fs.readFileSync(file, 'utf8');
const next = page.replace(/<!--accueil-->[\s\S]*<!--\/accueil-->/, () => `<!--accueil-->${authScreen('signin')}<!--/accueil-->`);
if (!process.argv.includes('--check')) fs.writeFileSync(file, next);
else if (next !== page) { console.error('index.html n’est pas à jour : lancer « node tools/accueil.mjs »'); process.exit(1); }
