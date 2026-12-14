import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
// Run after gh auth login. Check titles first to avoid creating duplicates.
for (const file of readdirSync('docs/tickets').filter(f => f.endsWith('.md')).sort()) {
  const path = `docs/tickets/${file}`;
  const title = readFileSync(path, 'utf8').split('\n')[0].replace(/^# /, '');
  const existing = spawnSync('gh', ['issue', 'list', '--repo', 'gasb150/financial', '--state', 'all', '--search', `"${title}" in:title`, '--json', 'title'], {encoding:'utf8'});
  if (existing.status !== 0) throw new Error(existing.stderr);
  if (JSON.parse(existing.stdout).some(i => i.title === title)) continue;
  const result = spawnSync('gh', ['issue', 'create', '--repo', 'gasb150/financial', '--title', title, '--body-file', path], {stdio:'inherit'});
  if (result.status !== 0) process.exit(result.status || 1);
}
