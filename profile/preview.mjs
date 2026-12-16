import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');

export async function validateSvgs() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (files.length === 0) {
    throw new Error('No SVG files found in profile/cards');
  }

  for (const file of files) {
    const full = path.join(CARDS_DIR, file);
    const content = await fs.readFile(full, 'utf8');

    if (!content.includes('<svg ') || !content.trim().endsWith('</svg>')) {
      throw new Error(`${file}: missing <svg> root or closing tag`);
    }
    if (/<script[\s>]/i.test(content)) {
      throw new Error(`${file}: <script> is forbidden`);
    }
    if (/:hover/i.test(content)) {
      throw new Error(`${file}: :hover is forbidden`);
    }
    const withoutXmlns = content.replaceAll('http://www.w3.org/2000/svg', '');
    if (/https?:\/\//i.test(withoutXmlns)) {
      throw new Error(`${file}: external URL found inside SVG`);
    }

    const meta = await sharp(Buffer.from(content)).metadata();
    if (!meta.width || !meta.height) {
      throw new Error(`${file}: sharp could not parse SVG dimensions`);
    }
  }

  return files.length;
}

function buildPreviewHtml(readmeHtmlLight, readmeHtmlDark) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>GitHub Profile README Preview (sobhit-singh)</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #111;
      color: #eee;
      padding: 24px;
    }
    .toolbar {
      max-width: 960px;
      margin: 0 auto 20px;
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
    }
    .btn {
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid #444;
      background: #222;
      color: #fff;
      cursor: pointer;
      font-weight: 600;
    }
    .btn.active { background: #E1141A; border-color: #E1141A; }
    .pane {
      max-width: 896px;
      margin: 0 auto 32px;
      padding: 32px;
      border-radius: 12px;
      border: 1px solid #30363d;
    }
    .pane.light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .pane.dark { background: #0d1117; color: #e6edf3; border-color: #30363d; }
    .pane img { max-width: 100%; height: auto; vertical-align: middle; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="toolbar">
    <strong>GitHub README Preview (896px width)</strong>
    <div>
      <button class="btn active" onclick="setMode('both', this)">Both</button>
      <button class="btn" onclick="setMode('light', this)">Light</button>
      <button class="btn" onclick="setMode('dark', this)">Dark</button>
    </div>
  </div>
  <div id="light-pane" class="pane light">${readmeHtmlLight}</div>
  <div id="dark-pane" class="pane dark">${readmeHtmlDark}</div>
  <script>
    function setMode(mode, btn) {
      document.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('light-pane').classList.toggle('hidden', mode === 'dark');
      document.getElementById('dark-pane').classList.toggle('hidden', mode === 'light');
    }
  </script>
</body>
</html>`;
}

function renderModeFromReadme(readme, mode) {
  return readme.replace(
    /<picture>[\s\S]*?<img src="profile\/cards\/([^"]+)-light\.svg" alt="([^"]*)" width="([^"]*)"><\/picture>/g,
    (_, name, alt, width) => `<img src="/profile/cards/${name}-${mode}.svg" alt="${alt}" width="${width}">`
  );
}

async function main() {
  const count = await validateSvgs();
  console.log(`Validated ${count} SVG files in profile/cards/.`);

  if (process.argv.includes('--check')) {
    return;
  }

  const port = Number(process.env.PORT || 4173);
  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (urlPath === '/' || urlPath === '/index.html') {
      const readme = await fs.readFile(path.join(ROOT_DIR, 'README.md'), 'utf8');
      const light = renderModeFromReadme(readme, 'light');
      const dark = renderModeFromReadme(readme, 'dark');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildPreviewHtml(light, dark));
      return;
    }

    if (urlPath.startsWith('/profile/cards/') && urlPath.endsWith('.svg')) {
      const filePath = path.join(ROOT_DIR, urlPath);
      try {
        const svg = await fs.readFile(filePath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
        res.end(svg);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`Preview server running at http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
