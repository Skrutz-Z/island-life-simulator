// Copies the simulator (../index.html) into public/ and adds the tracking script.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, '..', 'index.html');
if (!existsSync(src)) {
  console.log('No ../index.html found; keeping public/index.html as it is.');
  process.exit(0);
}
let html = readFileSync(src, 'utf8');
if (!html.includes('/track.js')) html = html.replace('</body>', '<script src="/track.js" defer></script>\n</body>');
writeFileSync(join(root, 'public', 'index.html'), html);
console.log('public/index.html updated from ../index.html');
