#!/usr/bin/env node
/**
 * Fashion Talk — Production Freeze & Branch Release Guard
 *
 * Ensures ongoing CPO/CTO feature evolution stays strictly isolated on `staging`
 * (`staging.fashiontalk.app` / Convex `fast-tern-486`).
 * Blocks accidental `npm run deploy:prod` or `npm run convex:prod` unless:
 *   1. Current git branch is `main`
 *   2. Working tree is clean
 *   3. `CONFIRM_PROD_DEPLOY=1` is explicitly set by the founder
 */
import { execSync } from 'node:child_process';

const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
const dirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim();
const confirmed = process.env.CONFIRM_PROD_DEPLOY === '1';

if (branch !== 'main') {
  console.error(
    `\n[PROD GUARD BLOCKED] Current branch is "${branch}". Production deploys are restricted strictly to "main".\n` +
      `Use "npm run convex:staging" and "npm run deploy:staging" for ongoing feature evolution.\n`,
  );
  process.exit(1);
}

if (dirty) {
  console.error(
    '\n[PROD GUARD BLOCKED] Working tree has uncommitted changes. Commit and verify on staging first.\n',
  );
  process.exit(1);
}

if (!confirmed) {
  console.error(
    '\n[PROD GUARD BLOCKED] Production is frozen at the stable baseline.\n' +
      'To promote a verified main release, run explicitly with: CONFIRM_PROD_DEPLOY=1 npm run deploy:prod\n',
  );
  process.exit(1);
}

console.log('[PROD GUARD PASSED] Verified clean main branch with explicit CONFIRM_PROD_DEPLOY=1.');
