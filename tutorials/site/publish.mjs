#!/usr/bin/env node
// Publishes the built companion site (videos included) to the repo's `gh-pages` branch, which
// GitHub Pages serves at https://kenneth705.github.io/GitScribe/.
//
//   node tutorials/site/build.mjs      # first: regenerate the site and copy in the videos
//   node tutorials/site/publish.mjs    # commit the site to gh-pages and push it
//
// The branch lives in a separate worktree (tutorials/.cache/gh-pages), so main is never touched.
// Each publish is a normal commit on top of the last one (no force-push).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SITE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(SITE, '..', '..');
const WT = path.join(REPO, 'tutorials', '.cache', 'gh-pages');
const SKIP = new Set(['build.mjs', 'publish.mjs', 'templates']);
const git = (args, cwd = REPO) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();

if (!fs.existsSync(path.join(SITE, 'videos'))) throw new Error('No videos in the site: run node tutorials/site/build.mjs first.');

git(['fetch', 'origin']);
const remote = git(['ls-remote', '--heads', 'origin', 'gh-pages']);
if (!fs.existsSync(path.join(WT, '.git'))) {
  fs.rmSync(WT, { recursive: true, force: true });
  git(['worktree', 'prune']);
  if (remote) git(['worktree', 'add', '-B', 'gh-pages', WT, 'origin/gh-pages']);
  else git(['worktree', 'add', '--orphan', '-b', 'gh-pages', WT]);
}

// Mirror the site into the worktree (everything except build sources).
for (const f of fs.readdirSync(WT)) if (f !== '.git') fs.rmSync(path.join(WT, f), { recursive: true, force: true });
for (const f of fs.readdirSync(SITE)) if (!SKIP.has(f)) fs.cpSync(path.join(SITE, f), path.join(WT, f), { recursive: true });
fs.writeFileSync(path.join(WT, '.nojekyll'), '');

git(['add', '-A'], WT);
if (!git(['status', '--porcelain'], WT)) { console.log('Site unchanged; nothing to publish.'); process.exit(0); }
const msg = `Publish GitScribe Essentials site (${new Date().toISOString().slice(0, 10)})`;
execFileSync('git', ['commit', '-q', '-m', msg], { cwd: WT, stdio: 'inherit' });
execFileSync('git', ['push', '-u', 'origin', 'gh-pages'], { cwd: WT, stdio: 'inherit' });
console.log('Pushed gh-pages. Live at https://kenneth705.github.io/GitScribe/ in a minute or two.');
