import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.join(__dirname, '..', 'fonts');

let regularBuffer = null;
let boldBuffer = null;

async function loadFonts() {
  if (!regularBuffer) {
    regularBuffer = await fs.readFile(path.join(FONTS_DIR, 'JetBrainsMono-Regular.ttf'));
  }
  if (!boldBuffer) {
    boldBuffer = await fs.readFile(path.join(FONTS_DIR, 'JetBrainsMono-Bold.ttf'));
  }
}

/**
 * Subset JetBrains Mono Regular and Bold to only the characters used in a card,
 * returning CSS @font-face rules with base64 woff2 data URIs.
 */
export async function buildFontFaceCss(textUsed) {
  await loadFonts();
  const uniqueChars = [...new Set([...(textUsed || ''), ' ', '0', '1'])].join('');

  const [regSubset, boldSubset] = await Promise.all([
    subsetFont(regularBuffer, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(boldBuffer, uniqueChars, { targetFormat: 'woff2' }),
  ]);

  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url('data:font/woff2;base64,${regSubset.toString('base64')}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url('data:font/woff2;base64,${boldSubset.toString('base64')}') format('woff2');
}
`.trim();
}
