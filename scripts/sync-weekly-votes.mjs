import fs from 'node:fs/promises';
import path from 'node:path';

const [owner, repo] = (process.env.GITHUB_REPOSITORY || 'beshnas/beshnas.github.io').split('/');
const token = process.env.GITHUB_TOKEN;
const root = process.cwd();
const headers = {
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
  'X-GitHub-Api-Version': '2022-11-28',
};
const api = async (url) => {
  const response = await fetch(`https://api.github.com${url}`, { headers });
  if (!response.ok) throw new Error(`${response.status} ${url}: ${await response.text()}`);
  return response.json();
};
const tehranKey = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short', hour: '2-digit', hour12: false,
  }).formatToParts(date).reduce((acc, part) => (acc[part.type] = part.value, acc), {});
  const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const before = days[parts.weekday] === 4 && Number(parts.hour) < 12;
  const since = (days[parts.weekday] + 7 - 4) % 7 + (before ? 7 : 0);
  const anchor = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) - since));
  return `${anchor.getUTCFullYear()}-${String(anchor.getUTCMonth() + 1).padStart(2, '0')}-${String(anchor.getUTCDate()).padStart(2, '0')}`;
};

const period = tehranKey();
const periodStart = new Date(`${period}T08:30:00.000Z`);
const issueNumbers = JSON.parse(await fs.readFile(path.join(root, '_data', 'issue_numbers.json'), 'utf8'));
const files = (await fs.readdir(path.join(root, '_businesses'))).filter((name) => name.endsWith('.md'));
const results = [];

for (const file of files) {
  const text = await fs.readFile(path.join(root, '_businesses', file), 'utf8');
  const slug = text.match(/^business_slug:\s*(.+)$/m)?.[1]?.trim();
  const issue = Number(issueNumbers[slug]);
  if (!slug || !issue) continue;
  const reactions = await api(`/repos/${owner}/${repo}/issues/${issue}/reactions?per_page=100`);
  const users = { positive: new Set(), negative: new Set() };
  for (const reaction of reactions) {
    if (new Date(reaction.created_at) < periodStart) continue;
    if (reaction.content === '+1') users.positive.add(reaction.user?.id);
    if (reaction.content === '-1') users.negative.add(reaction.user?.id);
  }
  results.push({ slug, issue_number: issue, score: users.positive.size, negative: users.negative.size });
}

const positive = results.filter((item) => item.score > 0)
  .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
const negative = results.filter((item) => item.negative > 0)
  .map((item) => ({ slug: item.slug, issue_number: item.issue_number, score: item.negative }))
  .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
await fs.writeFile(
  path.join(root, '_data', 'weekly_votes.json'),
  JSON.stringify({ period, positive, negative }, null, 2) + '\n',
);
console.log(`Updated ${results.length} businesses for period ${period}`);
