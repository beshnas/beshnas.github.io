import fs from 'node:fs/promises';
import path from 'node:path';

const [owner, repo] = (process.env.GITHUB_REPOSITORY || 'beshnas/beshnas.github.io').split('/');
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is required');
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
    weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).reduce((acc, part) => (acc[part.type] = part.value, acc), {});
  const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const before = days[parts.weekday] === 4 && Number(parts.hour) < 12;
  const since = (days[parts.weekday] + 7 - 4) % 7 + (before ? 7 : 0);
  const anchor = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) - since));
  return `${anchor.getUTCFullYear()}-${String(anchor.getUTCMonth() + 1).padStart(2, '0')}-${String(anchor.getUTCDate()).padStart(2, '0')}`;
};
const unquote = (value = '') => value.trim().replace(/^(?:"([\s\S]*)"|'([\s\S]*)')$/, (_, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted);
const field = (text, key) => {
  const match = text.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return match ? unquote(match[1]) : '';
};
const fetchAllReactions = async (issue) => {
  const all = [];
  for (let page = 1; ; page += 1) {
    const batch = await api(`/repos/${owner}/${repo}/issues/${issue}/reactions?per_page=100&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) return all;
  }
};
const countReactions = (reactions, periodStart = null) => {
  const users = { positive: new Set(), negative: new Set() };
  for (const reaction of reactions) {
    if (periodStart && new Date(reaction.created_at) < periodStart) continue;
    if (reaction.user?.id == null) continue;
    if (reaction.content === '+1') users.positive.add(reaction.user.id);
    if (reaction.content === '-1') users.negative.add(reaction.user.id);
  }
  return { score: users.positive.size, negative: users.negative.size };
};
const sortByScore = (list, key) => list.filter((item) => item.score > 0)
  .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));

const period = tehranKey();
const periodStart = new Date(`${period}T08:30:00.000Z`);
const issueNumbers = JSON.parse(await fs.readFile(path.join(root, '_data', 'issue_numbers.json'), 'utf8'));
const files = (await fs.readdir(path.join(root, '_businesses'))).filter((name) => name.endsWith('.md'));
const weeklyResults = [];
const totalResults = [];

for (const file of files) {
  const text = await fs.readFile(path.join(root, '_businesses', file), 'utf8');
  const slug = field(text, 'business_slug');
  const frontMatterIssue = Number(field(text, 'issue_number'));
  const issue = frontMatterIssue || Number(issueNumbers[slug]);
  if (!slug || !issue) {
    console.warn(`Skipping ${file}: no business slug or rating issue number`);
    continue;
  }
  const reactions = await fetchAllReactions(issue);
  const weekly = countReactions(reactions, periodStart);
  const total = countReactions(reactions);
  weeklyResults.push({ slug, issue_number: issue, score: weekly.score, negative: weekly.negative });
  totalResults.push({ slug, issue_number: issue, score: total.score, negative: total.negative });
}

const positive = sortByScore(weeklyResults, 'score');
const negative = weeklyResults.filter((item) => item.negative > 0)
  .map((item) => ({ slug: item.slug, issue_number: item.issue_number, score: item.negative }))
  .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
const totalPositive = totalResults.filter((item) => item.score > 0)
  .map((item) => ({ slug: item.slug, issue_number: item.issue_number, score: item.score }))
  .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
const totalNegative = totalResults.filter((item) => item.negative > 0)
  .map((item) => ({ slug: item.slug, issue_number: item.issue_number, score: item.negative }))
  .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));

await fs.writeFile(
  path.join(root, '_data', 'weekly_votes.json'),
  JSON.stringify({ period, positive, negative }, null, 2) + '\n',
);
await fs.writeFile(
  path.join(root, '_data', 'total_votes.json'),
  JSON.stringify({ updated_at: new Date().toISOString(), positive: totalPositive, negative: totalNegative }, null, 2) + '\n',
);
console.log(`Updated ${weeklyResults.length} businesses for weekly period ${period} and lifetime totals.`);
