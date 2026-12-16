import sharp from 'sharp';
import { getIconMarkup } from './icons.mjs';
import { renderPixelText } from './pixelfont.mjs';
import {
  computeStreaks,
  escapeXml,
  formatShortDate,
  sampleBadge,
  shortHash,
  wrapSvg,
  wrapText,
} from './svg.mjs';

const CYCLE = '12s';

function squarePopCss(name = 'sqPop') {
  return `
    @keyframes ${name} {
      0%, 100% { opacity: 0; transform: scale(0.35); }
      6% { opacity: 1; transform: scale(1.08); }
      10%, 82% { opacity: 1; transform: scale(1); }
      90% { opacity: 0; transform: scale(0.35); }
    }
  `;
}

// 1. HEADER CARD (1280x420)
export async function renderHeaderCard({ config, avatarPath, theme }) {
  const width = 1280;
  const height = 420;
  const gridSize = 40;
  const cell = 8;
  const gap = 1;
  const ox = 36;
  const oy = 30;

  let portraitRects = '';
  try {
    const { data } = await sharp(avatarPath)
      .resize(gridSize, gridSize, { fit: 'cover', position: 'attention' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Sample corner pixels to detect plain background
    const cornerIdx = [0, (gridSize - 1) * 4, (gridSize * (gridSize - 1)) * 4, (gridSize * gridSize - 1) * 4];
    const cornerColors = cornerIdx.map((i) => [data[i], data[i + 1], data[i + 2]]);
    const bgR = Math.round(cornerColors.reduce((s, c) => s + c[0], 0) / 4);
    const bgG = Math.round(cornerColors.reduce((s, c) => s + c[1], 0) / 4);
    const bgB = Math.round(cornerColors.reduce((s, c) => s + c[2], 0) / 4);

    // Check if corners are uniform (plain background)
    const cornerSpread = cornerColors.reduce(
      (s, c) => s + Math.abs(c[0] - bgR) + Math.abs(c[1] - bgG) + Math.abs(c[2] - bgB),
      0
    );
    const hasPlainBg = cornerSpread < 120;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const idx = (r * gridSize + c) * 4;
        const R = data[idx];
        const G = data[idx + 1];
        const B = data[idx + 2];
        const A = data[idx + 3];

        let shade = 0;
        if (A > 40) {
          const distBg = Math.abs(R - bgR) + Math.abs(G - bgG) + Math.abs(B - bgB);
          if (!hasPlainBg || distBg > 36) {
            const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255; // 0 dark .. 1 bright
            // Flip shades between light and dark mode so it always reads as a face
            const mapped = theme.mode === 'light' ? 1 - lum : lum;
            shade = Math.min(6, Math.max(1, Math.round(mapped * 5) + 1));
          }
        }

        const x = ox + c * (cell + gap);
        const y = oy + r * (cell + gap);
        const delay = ((r + c) * 0.014).toFixed(3);
        const fill = theme.portrait[shade];
        portraitRects += `<rect class="sq p-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}" style="animation-delay:${delay}s"/>`;
      }
    }
  } catch {
    // Fallback geometric avatar if image missing
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const x = ox + c * (cell + gap);
        const y = oy + r * (cell + gap);
        const shade = (r + c) % 5 === 0 ? 4 : 0;
        portraitRects += `<rect class="sq p-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${theme.portrait[shade]}"/>`;
      }
    }
  }

  // Right: 5x7 pixel font on a grid of squares
  const nameMatrix = renderPixelText(config.shortName || config.username);
  const nameCols = nameMatrix[0]?.length ?? 0;
  const gridCols = Math.max(40, nameCols + 4);
  const gridRows = 11;
  const colOffset = Math.floor((gridCols - nameCols) / 2);
  const rowOffset = 2;
  const nCell = 13;
  const nGap = 3;
  const nx = 440;
  const ny = 48;

  let nameGrid = '';
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const mr = r - rowOffset;
      const mc = c - colOffset;
      const isLetter = mr >= 0 && mr < 7 && mc >= 0 && mc < nameCols && nameMatrix[mr][mc];
      const x = nx + c * (nCell + nGap);
      const y = ny + r * (nCell + nGap);
      const seed = (r * 31 + c * 17 + 7) % 11;
      const bgLevel = seed > 7 ? 2 : seed > 4 ? 1 : 0;

      if (isLetter) {
        const delay = (0.35 + c * 0.032).toFixed(3);
        const sweepDelay = (1.6 + c * 0.025).toFixed(3);
        nameGrid += `<rect class="sq" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[bgLevel]}"/>`;
        nameGrid += `<rect class="sq name-lit" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.accentBright}" style="animation-delay:${delay}s"/>`;
        nameGrid += `<rect class="sq name-sweep" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="#FFFFFF" style="animation-delay:${sweepDelay}s"/>`;
      } else {
        const delay = ((r + c) * 0.012).toFixed(3);
        nameGrid += `<rect class="sq bg-sq" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[bgLevel]}" style="animation-delay:${delay}s"/>`;
      }
    }
  }

  const role = config.role || '';
  const roleLines = wrapText(role, 64, 2);
  const location = config.location || '';
  const handle = `@${config.username || ''}`;
  const fontText = `${roleLines.join(' ')}${location}${handle}`;
  const locY = roleLines.length > 1 ? 336 : 314;
  const handleY = roleLines.length > 1 ? 368 : 346;

  const extraCss = `
    ${squarePopCss('pPop')}
    .p-sq { animation: pPop ${CYCLE} ease-in-out infinite both; }
    .bg-sq { animation: pPop ${CYCLE} ease-in-out infinite both; }
    @keyframes nameLight {
      0%, 4% { opacity: 0; transform: scale(0.6); }
      11%, 82% { opacity: 1; transform: scale(1); }
      90%, 100% { opacity: 0; transform: scale(0.6); }
    }
    .name-lit { animation: nameLight ${CYCLE} ease-in-out infinite both; }
    @keyframes sweep {
      0%, 14% { opacity: 0; }
      20% { opacity: 0.55; }
      28%, 100% { opacity: 0; }
    }
    .name-sweep { animation: sweep ${CYCLE} ease-in-out infinite both; }
    @keyframes fadeUp {
      0%, 8% { opacity: 0; transform: translateY(8px); }
      18%, 82% { opacity: 1; transform: translateY(0); }
      90%, 100% { opacity: 0; transform: translateY(8px); }
    }
    .meta-line { animation: fadeUp ${CYCLE} ease-out infinite both; animation-delay: 0.6s; }
  `;

  const body = `
    ${portraitRects}
    ${nameGrid}
    <g class="meta-line">
      ${roleLines
        .map(
          (line, i) =>
            `<text x="440" y="${282 + i * 26}" font-size="18.5" font-weight="700" fill="${theme.text}">${escapeXml(line)}</text>`
        )
        .join('')}
      <rect x="440" y="${locY}" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
      <text x="462" y="${locY + 11}" font-size="15" font-weight="400" fill="${theme.secondary}">${escapeXml(location)}</text>
      <rect x="440" y="${handleY}" width="150" height="28" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      <text x="515" y="${handleY + 19}" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.accentBright}">${escapeXml(handle)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${config.shortName || config.username} — GitHub Profile Header`,
    theme,
    fontText,
    extraCss,
    body,
  });
}

// 2. ABOUT CARD (1280x310)
export async function renderAboutCard({ config, theme }) {
  const width = 1280;
  const height = 310;
  const commits = (config.about || []).slice(0, 5);
  const startY = 86;
  const rowH = 52;
  const lineLen = Math.max(40, (commits.length - 1) * rowH);

  let rows = '';
  let allText = 'git log --graph --oneline (HEAD -> main) ';

  commits.forEach((c, i) => {
    const y = startY + i * rowH;
    const hash = shortHash(`${c.message}|${c.date}|${i}`);
    const isHead = i === 0;
    const msgX = isHead ? 286 : 162;
    const delay = (0.18 + i * 0.22).toFixed(2);
    allText += `${hash} ${c.message} ${c.date} `;

    rows += `
    <g class="commit-row" style="animation-delay:${delay}s">
      <rect x="46" y="${y - 6}" width="12" height="12" rx="3" fill="${isHead ? theme.accentBright : theme.squares[2]}" stroke="${theme.bg}" stroke-width="2"/>
      <text x="76" y="${y + 4}" font-size="14" font-weight="700" fill="${theme.accentBright}">${hash}</text>
      ${
        isHead
          ? `<rect x="148" y="${y - 12}" width="124" height="22" rx="5" fill="${theme.squares[1]}" stroke="${theme.accent}" stroke-width="1"/>
             <text x="210" y="${y + 3}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.accentBright}">(HEAD -&gt; main)</text>`
          : ''
      }
      <text x="${msgX}" y="${y + 4}" font-size="15" font-weight="400" fill="${theme.text}">${escapeXml(c.message)}</text>
      <text x="1242" y="${y + 4}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondary}">${escapeXml(c.date)}</text>
    </g>`;
  });

  const extraCss = `
    @keyframes drawLine {
      0%, 2% { stroke-dashoffset: ${lineLen}; }
      18%, 84% { stroke-dashoffset: 0; }
      92%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: ${lineLen};
      animation: drawLine ${CYCLE} ease-in-out infinite both;
    }
    @keyframes rowIn {
      0%, 4% { opacity: 0; transform: translateX(-10px); }
      14%, 84% { opacity: 1; transform: translateX(0); }
      92%, 100% { opacity: 0; transform: translateX(-10px); }
    }
    .commit-row { animation: rowIn ${CYCLE} ease-out infinite both; }
  `;

  const body = `
    <rect x="36" y="26" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="58" y="37" font-size="14" font-weight="700" fill="${theme.secondary}">git log --graph --oneline</text>
    <line class="branch-line" x1="52" y1="${startY}" x2="52" y2="${startY + lineLen}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>
    ${rows}
  `;

  return wrapSvg({
    width,
    height,
    title: 'About — git log',
    theme,
    fontText: allText,
    extraCss,
    body,
  });
}

// 3. STACK CARD (1280x320)
export async function renderStackCard({ config, theme }) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileW = 138;
  const tileH = 104;
  const gap = 14;
  const startX = 39;
  const startY = 66;
  const height = startY + rows * tileH + (rows - 1) * gap + 32;

  let tiles = '';
  let allText = 'TECH STACK ';

  tools.forEach((tool, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (idx * 0.06).toFixed(2);
    const iconSvg = getIconMarkup(tool.icon || tool.name, theme.text);
    allText += `${tool.name} `;

    tiles += `
    <g class="sq tile" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
      <svg x="${x + tileW / 2 - 16}" y="${y + 20}" width="32" height="32" viewBox="0 0 24 24">
        ${iconSvg}
      </svg>
      <text x="${x + tileW / 2}" y="${y + 80}" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.text}">${escapeXml(tool.name)}</text>
    </g>`;
  });

  const extraCss = `
    @keyframes flipIn {
      0%, 2% { opacity: 0; transform: scaleY(0.15) scaleX(0.92); }
      10%, 82% { opacity: 1; transform: scaleY(1) scaleX(1); }
      90%, 100% { opacity: 0; transform: scaleY(0.15) scaleX(0.92); }
    }
    .tile { animation: flipIn ${CYCLE} ease-out infinite both; }
  `;

  const body = `
    <rect x="38" y="26" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="60" y="37" font-size="14" font-weight="700" fill="${theme.secondary}">TECH STACK</text>
    ${tiles}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Tech Stack',
    theme,
    fontText: allText,
    extraCss,
    body,
  });
}

// 4. STATS CARD (630x340, half width)
export async function renderStatsCard({ data, theme }) {
  const width = 630;
  const height = 340;
  const s = data.stats;
  const items = [
    { label: 'Commits', value: s.commits ?? 0 },
    { label: 'PRs', value: s.prs ?? 0 },
    { label: 'Issues', value: s.issues ?? 0 },
    { label: 'Stars', value: s.stars ?? 0 },
    { label: 'Repos', value: s.repos ?? 0 },
  ];

  const maxBlocks = 10;
  const blockW = 54;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 276;
  const colStart = 76;
  const colStep = 106;

  let towers = '';
  let allText = 'GITHUB STATS Sample data ';

  items.forEach((item, colIdx) => {
    const x = colStart + colIdx * colStep;
    const count = item.value;
    // Log scale so small numbers still show clearly
    const blocks =
      count <= 0 ? 1 : Math.min(maxBlocks, Math.max(2, Math.round(Math.log10(count + 1) * 3.4)));
    allText += `${item.label} ${count} `;

    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = count <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil(((b + 1) / blocks) * 4)));
      const delay = (colIdx * 0.12 + b * 0.05).toFixed(2);
      towers += `<rect class="sq block-drop" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`;
    }

    const numY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (colIdx * 0.12 + blocks * 0.05 + 0.06).toFixed(2);
    towers += `
      <text class="num-pop" x="${x + blockW / 2}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}" style="animation-delay:${numDelay}s">${count}</text>
      <text x="${x + blockW / 2}" y="${baseY + 22}" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.secondary}">${item.label}</text>
    `;
  });

  const extraCss = `
    @keyframes dropIn {
      0%, 2% { opacity: 0; transform: translateY(-18px) scale(0.8); }
      11%, 82% { opacity: 1; transform: translateY(0) scale(1); }
      90%, 100% { opacity: 0; transform: translateY(-18px) scale(0.8); }
    }
    .block-drop { animation: dropIn ${CYCLE} ease-out infinite both; }
    @keyframes numFade {
      0%, 5% { opacity: 0; }
      14%, 82% { opacity: 1; }
      90%, 100% { opacity: 0; }
    }
    .num-pop { animation: numFade ${CYCLE} ease-out infinite both; }
  `;

  const body = `
    <rect x="30" y="26" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="52" y="37" font-size="14" font-weight="700" fill="${theme.secondary}">GITHUB STATS</text>
    ${data.isSample ? sampleBadge(width - 122, 20, theme) : ''}
    ${towers}
  `;

  return wrapSvg({
    width,
    height,
    title: 'GitHub Stats',
    theme,
    fontText: allText,
    extraCss,
    body,
  });
}

// 5. LANGUAGES CARD (630x340, half width, 10x10 grid = 1% per square)
export async function renderLanguagesCard({ data, theme }) {
  const width = 630;
  const height = 340;
  const rawLangs = (data.languages || []).filter((l) => l.size > 0);
  const totalSize = rawLangs.reduce((s, l) => s + l.size, 0) || 1;

  const top = rawLangs.slice(0, 5).map((l, idx) => ({
    name: l.name,
    pctExact: (l.size / totalSize) * 100,
    color: l.color || theme.squares[4 - (idx % 4)],
  }));

  const restSize = rawLangs.slice(5).reduce((s, l) => s + l.size, 0);
  if (restSize > 0) {
    top.push({
      name: 'Other',
      pctExact: (restSize / totalSize) * 100,
      color: theme.secondary,
    });
  }

  // Largest-remainder rounding so squares sum to exactly 100
  const items = top.map((l) => ({
    ...l,
    pct: Math.floor(l.pctExact),
    rem: l.pctExact - Math.floor(l.pctExact),
  }));
  let sum = items.reduce((s, l) => s + l.pct, 0);
  const byRem = [...items].sort((a, b) => b.rem - a.rem);
  for (let i = 0; sum < 100 && i < byRem.length; i++) {
    byRem[i].pct++;
    sum++;
  }
  const visible = items.filter((i) => i.pct > 0);

  const cellColors = [];
  for (const item of visible) {
    for (let k = 0; k < item.pct; k++) {
      cellColors.push(item.color);
    }
  }
  while (cellColors.length < 100) cellColors.push(theme.squares[0]);

  const gx = 34;
  const gy = 68;
  const cell = 20;
  const gap = 3;
  let grid = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx + c * (cell + gap);
    const y = gy + r * (cell + gap);
    const delay = (i * 0.015).toFixed(3);
    grid += `<rect class="sq lang-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${cellColors[i]}" style="animation-delay:${delay}s"/>`;
  }

  let legend = '';
  let allText = 'TOP LANGUAGES Sample data % ';
  visible.forEach((item, idx) => {
    const ly = 94 + idx * 36;
    allText += `${item.name} ${item.pct}% `;
    legend += `
      <rect x="304" y="${ly - 12}" width="14" height="14" rx="3.5" fill="${item.color}"/>
      <text x="328" y="${ly}" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(item.name)}</text>
      <text x="592" y="${ly}" text-anchor="end" font-size="14" font-weight="700" fill="${theme.secondary}">${item.pct}%</text>
    `;
  });

  const extraCss = `
    ${squarePopCss('langPop')}
    .lang-sq { animation: langPop ${CYCLE} ease-in-out infinite both; }
  `;

  const body = `
    <rect x="30" y="26" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="52" y="37" font-size="14" font-weight="700" fill="${theme.secondary}">TOP LANGUAGES</text>
    ${data.isSample ? sampleBadge(width - 122, 20, theme) : ''}
    ${grid}
    ${legend}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Top Languages',
    theme,
    fontText: allText,
    extraCss,
    body,
  });
}

// 6. STREAK CARD (1280x310)
export async function renderStreakCard({ data, theme }) {
  const width = 1280;
  const height = 310;
  const streaks = computeStreaks(data.calendar);
  const weeks = (data.calendar?.weeks ?? []).slice(-53);

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const gx = 36;
  const gy = 86;
  const cell = 11;
  const gap = 3;

  // Order longest-streak dates so they light up day-by-day
  const streakDates = [...streaks.longest.dates].sort();
  const streakIndex = new Map(streakDates.map((d, i) => [d, i]));

  let graph = '';
  weeks.forEach((week, w) => {
    (week.contributionDays ?? []).forEach((day, d) => {
      const x = gx + w * (cell + gap);
      const y = gy + d * (cell + gap);
      const lvl = levelMap[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const baseDelay = (w * 0.015 + d * 0.01).toFixed(3);
      graph += `<rect class="sq g-sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${theme.squares[lvl]}" style="animation-delay:${baseDelay}s"/>`;

      if (streakIndex.has(day.date)) {
        const sIdx = streakIndex.get(day.date);
        const sDelay = (1.1 + sIdx * 0.04).toFixed(3);
        graph += `<rect class="sq streak-lit" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${theme.accentBright}" style="animation-delay:${sDelay}s"/>`;
      }
    });
  });

  const curRange =
    streaks.current.count > 0
      ? `${formatShortDate(streaks.current.start)} - ${formatShortDate(streaks.current.end)}`
      : 'No active streak';
  const longRange =
    streaks.longest.count > 0
      ? `${formatShortDate(streaks.longest.start)} - ${formatShortDate(streaks.longest.end)}`
      : '—';

  const statsBox = [
    { label: 'Total Contributions', value: `${streaks.totalContributions}`, sub: 'Last 12 months' },
    { label: 'Current Streak', value: `${streaks.current.count} days`, sub: curRange },
    { label: 'Longest Streak', value: `${streaks.longest.count} days`, sub: longRange },
  ];

  let rightPanel = '';
  let allText = 'CONTRIBUTION STREAK Sample data ';
  statsBox.forEach((box, i) => {
    const by = 66 + i * 74;
    allText += `${box.label} ${box.value} ${box.sub} `;
    rightPanel += `
      <rect x="820" y="${by}" width="424" height="62" rx="10" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
      <text x="840" y="${by + 25}" font-size="12.5" font-weight="700" fill="${theme.secondary}">${box.label}</text>
      <text x="840" y="${by + 47}" font-size="12" font-weight="400" fill="${theme.secondary}">${escapeXml(box.sub)}</text>
      <text x="1224" y="${by + 39}" text-anchor="end" font-size="20" font-weight="700" fill="${i === 2 ? theme.accentBright : theme.text}">${escapeXml(box.value)}</text>
    `;
  });

  const extraCss = `
    ${squarePopCss('gPop')}
    .g-sq { animation: gPop ${CYCLE} ease-in-out infinite both; }
    @keyframes streakGlow {
      0%, 10% { opacity: 0; transform: scale(0.5); }
      18%, 82% { opacity: 1; transform: scale(1.12); }
      90%, 100% { opacity: 0; transform: scale(0.5); }
    }
    .streak-lit { animation: streakGlow ${CYCLE} ease-out infinite both; }
  `;

  const body = `
    <rect x="36" y="26" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="58" y="37" font-size="14" font-weight="700" fill="${theme.secondary}">CONTRIBUTION STREAK</text>
    ${data.isSample ? sampleBadge(width - 132, 20, theme) : ''}
    ${graph}
    <text x="36" y="218" font-size="12" font-weight="400" fill="${theme.secondary}">Highlighted squares show longest streak (${streaks.longest.count} days)</text>
    ${rightPanel}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Contribution Streak',
    theme,
    fontText: allText,
    extraCss,
    body,
  });
}

// 7A. PROJECTS HEADING CARD (1280x88)
export async function renderProjectsHeadingCard({ theme }) {
  const width = 1280;
  const height = 88;
  let squares = '';
  for (let i = 0; i < 6; i++) {
    const shade = (i % 4) + 1;
    squares += `<rect class="sq p-hd" x="${1110 + i * 22}" y="36" width="16" height="16" rx="3.5" fill="${theme.squares[shade]}" style="animation-delay:${(i * 0.08).toFixed(2)}s"/>`;
  }

  const extraCss = `
    ${squarePopCss('hdPop')}
    .p-hd { animation: hdPop ${CYCLE} ease-in-out infinite both; }
  `;

  const body = `
    <rect x="36" y="36" width="16" height="16" rx="3.5" fill="${theme.accent}"/>
    <text x="64" y="49" font-size="18" font-weight="700" fill="${theme.text}">SELECTED PROJECTS</text>
    ${squares}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Selected Projects',
    theme,
    fontText: 'SELECTED PROJECTS',
    extraCss,
    body,
  });
}

// 7B. PROJECT CARD (630x220, half width)
export async function renderProjectCard({ project, index, theme }) {
  const width = 630;
  const height = 220;
  const descLines = wrapText(project.description, 56, 2);
  const tags = (project.tags || []).slice(0, 3);
  const langColor =
    {
      TypeScript: '#3178C6',
      Python: '#3572A5',
      Go: '#00ADD8',
      JavaScript: '#F1E05A',
      Rust: '#DEA584',
      HTML: '#E34C26',
    }[project.language] ?? theme.accentBright;

  let tagsMarkup = '';
  let tx = 596;
  let allText = `${project.name} ${descLines.join(' ')} ${project.language || ''} `;

  for (let i = tags.length - 1; i >= 0; i--) {
    const tag = tags[i];
    allText += `${tag} `;
    const pw = Math.max(54, tag.length * 8 + 20);
    tx -= pw;
    tagsMarkup += `
      <rect x="${tx}" y="166" width="${pw}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${tx + pw / 2}" y="182" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.secondary}">${escapeXml(tag)}</text>
    `;
    tx -= 8;
  }

  let accentBar = '';
  for (let i = 0; i < 6; i++) {
    const delay = (index * 0.1 + i * 0.05).toFixed(2);
    accentBar += `<rect class="sq bar-sq" x="${30 + i * 16}" y="22" width="11" height="11" rx="2.5" fill="${theme.squares[Math.min(4, (i % 4) + 1)]}" style="animation-delay:${delay}s"/>`;
  }

  const extraCss = `
    ${squarePopCss('projPop')}
    .bar-sq { animation: projPop ${CYCLE} ease-in-out infinite both; }
  `;

  const body = `
    ${accentBar}
    <text x="30" y="68" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>
    ${descLines
      .map(
        (line, i) =>
          `<text x="30" y="${102 + i * 24}" font-size="14" font-weight="400" fill="${theme.secondary}">${escapeXml(line)}</text>`
      )
      .join('')}
    <rect x="30" y="172" width="12" height="12" rx="3" fill="${langColor}"/>
    <text x="50" y="183" font-size="13.5" font-weight="700" fill="${theme.text}">${escapeXml(project.language || 'Code')}</text>
    ${tagsMarkup}
  `;

  return wrapSvg({
    width,
    height,
    title: `Project: ${project.name}`,
    theme,
    fontText: allText,
    extraCss,
    body,
  });
}

// 8. LINK BUTTON CARD (300x92, quarter width)
export async function renderLinkCard({ link, index, theme }) {
  const width = 300;
  const height = 92;
  const iconSvg = getIconMarkup(link.icon || link.label, theme.accentBright);
  const delay = (index * 0.12).toFixed(2);

  const extraCss = `
    ${squarePopCss('linkPop')}
    .link-sq { animation: linkPop ${CYCLE} ease-in-out infinite both; }
  `;

  const body = `
    <rect class="sq link-sq" x="20" y="20" width="52" height="52" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2" style="animation-delay:${delay}s"/>
    <svg x="32" y="32" width="28" height="28" viewBox="0 0 24 24">
      ${iconSvg}
    </svg>
    <text x="90" y="52" font-size="18" font-weight="700" fill="${theme.text}">${escapeXml(link.label)}</text>
  `;

  return wrapSvg({
    width,
    height,
    title: `Link: ${link.label}`,
    theme,
    fontText: link.label,
    extraCss,
    body,
  });
}

// 9. FOOTER CARD (1280x110)
export async function renderFooterCard({ theme }) {
  const width = 1280;
  const height = 110;
  const totalSquares = 24;
  let bar = '';

  for (let i = 0; i < totalSquares; i++) {
    const x = 36 + i * 18;
    const delay = (0.3 + i * 0.045).toFixed(3);
    const shade = Math.min(4, Math.floor((i / totalSquares) * 4) + 1);
    bar += `<rect class="sq" x="${x}" y="60" width="13" height="13" rx="3" fill="${theme.squares[0]}"/>`;
    bar += `<rect class="sq bar-fill" x="${x}" y="60" width="13" height="13" rx="3" fill="${theme.squares[shade]}" style="animation-delay:${delay}s"/>`;
  }

  const extraCss = `
    @keyframes fillSq {
      0%, 3% { opacity: 0; transform: scale(0.4); }
      9%, 82% { opacity: 1; transform: scale(1); }
      90%, 100% { opacity: 0; transform: scale(0.4); }
    }
    .bar-fill { animation: fillSq ${CYCLE} ease-out infinite both; }
    @keyframes doneFade {
      0%, 14% { opacity: 0; }
      20%, 82% { opacity: 1; }
      90%, 100% { opacity: 0; }
    }
    .done-msg { animation: doneFade ${CYCLE} ease-out infinite both; }
  `;

  const body = `
    <text x="36" y="42" font-size="16" font-weight="700" fill="${theme.text}">$ git push origin main</text>
    ${bar}
    <text class="done-msg" x="486" y="72" font-size="15" font-weight="700" fill="${theme.accentBright}">Everything up-to-date</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Footer — git push origin main',
    theme,
    fontText: '$ git push origin main Everything up-to-date',
    extraCss,
    body,
  });
}
