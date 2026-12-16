import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard,
} from './lib/cards.mjs';
import { getSampleData } from './lib/sample.mjs';
import { escapeXml } from './lib/svg.mjs';
import { getTheme } from './lib/theme.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

async function loadGitHubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    return getSampleData(username);
  }
}

function pictureTag(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-light.svg" alt="${escapeXml(alt)}" width="${width}"></picture>`;
}

function linkedPicture(url, name, alt, width) {
  return `<a href="${escapeXml(url)}">${pictureTag(name, alt, width)}</a>`;
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const lines = [
    '<div align="center">',
    '',
    pictureTag('header', `${config.shortName || config.username} — ${config.role}`, '100%'),
    '',
    pictureTag('about', 'About — git log', '100%'),
    '',
    pictureTag('stack', 'Tech Stack', '100%'),
    '',
    `${pictureTag('stats', 'GitHub Stats', '49%')} ${pictureTag('languages', 'Top Languages', '49%')}`,
    '',
    pictureTag('streak', 'Contribution Streak', '100%'),
    '',
    pictureTag('projects-heading', 'Selected Projects', '100%'),
    '',
  ];

  if (projects.length >= 2) {
    lines.push(
      `${linkedPicture(projects[0].url, 'project-0', `${projects[0].name} — ${projects[0].description}`, '49%')} ${linkedPicture(projects[1].url, 'project-1', `${projects[1].name} — ${projects[1].description}`, '49%')}`
    );
    lines.push('');
  }
  if (projects.length >= 4) {
    lines.push(
      `${linkedPicture(projects[2].url, 'project-2', `${projects[2].name} — ${projects[2].description}`, '49%')} ${linkedPicture(projects[3].url, 'project-3', `${projects[3].name} — ${projects[3].description}`, '49%')}`
    );
    lines.push('');
  }

  if (links.length) {
    lines.push(
      links
        .map((link, i) => linkedPicture(link.url, `link-${i}`, `${link.label} link`, '23%'))
        .join(' ')
    );
    lines.push('');
  }

  lines.push(pictureTag('footer', 'git push origin main — Everything up-to-date', '100%'));
  lines.push('');
  lines.push('</div>');
  lines.push('');

  return lines.join('\n');
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadGitHubData(config.username);
  const avatarPath = path.resolve(ROOT_DIR, config.avatar || 'profile/avatar.png');

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const tasks = [];
  for (const mode of ['light', 'dark']) {
    const theme = getTheme(mode, config.accent);

    const writeCard = async (baseName, svgPromise) => {
      const svg = await svgPromise;
      await fs.writeFile(path.join(CARDS_DIR, `${baseName}-${mode}.svg`), svg, 'utf8');
    };

    tasks.push(writeCard('header', renderHeaderCard({ config, avatarPath, theme })));
    tasks.push(writeCard('about', renderAboutCard({ config, theme })));
    tasks.push(writeCard('stack', renderStackCard({ config, theme })));
    tasks.push(writeCard('stats', renderStatsCard({ data, theme })));
    tasks.push(writeCard('languages', renderLanguagesCard({ data, theme })));
    tasks.push(writeCard('streak', renderStreakCard({ data, theme })));
    tasks.push(writeCard('projects-heading', renderProjectsHeadingCard({ theme })));

    (config.projects || []).slice(0, 4).forEach((project, index) => {
      tasks.push(writeCard(`project-${index}`, renderProjectCard({ project, index, theme })));
    });

    (config.links || []).slice(0, 4).forEach((link, index) => {
      tasks.push(writeCard(`link-${index}`, renderLinkCard({ link, index, theme })));
    });

    tasks.push(writeCard('footer', renderFooterCard({ theme })));
  }

  await Promise.all(tasks);
  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');

  console.log(
    `Rendered ${tasks.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
