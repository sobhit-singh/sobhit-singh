import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const QUERY = `
query ProfileData($login: String!, $after: String) {
  user(login: $login) {
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

async function graphql(token, query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN set; skipping GitHub API fetch (render will use sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) {
    throw new Error('Missing "username" in profile/config.json');
  }

  let after = null;
  let userSummary = null;
  const repoNodes = [];

  do {
    const data = await graphql(token, QUERY, { login, after });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${login}" not found`);
    }
    if (!userSummary) {
      userSummary = user;
    }
    repoNodes.push(...(user.repositories?.nodes ?? []));
    const pageInfo = user.repositories?.pageInfo;
    after = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
  } while (after);

  const langMap = new Map();
  let totalStars = 0;

  for (const repo of repoNodes) {
    totalStars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const existing = langMap.get(name) ?? {
        name,
        size: 0,
        color: edge.node?.color ?? '#888888',
      };
      existing.size += edge.size ?? 0;
      langMap.set(name, existing);
    }
  }

  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
  const cc = userSummary.contributionsCollection;

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: login,
    stats: {
      commits: cc.totalCommitContributions ?? 0,
      prs: cc.totalPullRequestContributions ?? 0,
      issues: cc.totalIssueContributions ?? 0,
      stars: totalStars,
      repos: userSummary.repositories?.totalCount ?? repoNodes.length,
      followers: userSummary.followers?.totalCount ?? 0,
    },
    calendar: cc.contributionCalendar,
    languages,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for "${login}" to ${path.relative(process.cwd(), OUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
