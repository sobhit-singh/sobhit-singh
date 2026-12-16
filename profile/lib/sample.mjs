// Deterministic sample data used only when profile/data/github.json is missing.

export function getSampleData(username = 'developer') {
  const weeks = [];
  const start = new Date(Date.UTC(2025, 0, 5));
  let totalContributions = 0;

  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setUTCDate(start.getUTCDate() + w * 7 + d);
      const seed = (w * 13 + d * 7 + 5) % 19;
      let count = 0;
      if (w >= 18 && w <= 22) {
        count = 3 + ((w + d) % 6);
      } else if (seed > 7) {
        count = seed - 6;
      }
      totalContributions += count;
      const level =
        count === 0
          ? 'NONE'
          : count <= 2
            ? 'FIRST_QUARTILE'
            : count <= 5
              ? 'SECOND_QUARTILE'
              : count <= 9
                ? 'THIRD_QUARTILE'
                : 'FOURTH_QUARTILE';
      contributionDays.push({
        date: dt.toISOString().slice(0, 10),
        contributionCount: count,
        contributionLevel: level,
      });
    }
    weeks.push({ contributionDays });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 342,
      prs: 28,
      issues: 14,
      stars: 46,
      repos: 18,
      followers: 24,
    },
    calendar: {
      totalContributions,
      weeks,
    },
    languages: [
      { name: 'TypeScript', size: 420000, color: '#3178C6' },
      { name: 'Python', size: 270000, color: '#3572A5' },
      { name: 'Go', size: 170000, color: '#00ADD8' },
      { name: 'HTML', size: 80000, color: '#E34C26' },
      { name: 'CSS', size: 60000, color: '#563D7C' },
    ],
  };
}
