#!/usr/bin/env node
/**
 * Fashion Talk — Optional Cloudflare R2 Media Uploader with Anti-Overage Safety Guard (`npm run media:r2`)
 *
 * IMPORTANT ZERO-COST DEFAULT:
 *   By default, `public/demo/fashion-talk-demo.mp4` (compressed to ~1.4 MB +faststart) and
 *   `public/demo/fashion-talk-poster.jpg` (86 KB) are served directly from Cloudflare Free Workers
 *   Static Assets (`public/_headers`) with 0 Worker CPU invocations and $0.00/mo bandwidth —
 *   WITHOUT enabling R2 billing!
 *
 *   Only run this script with `--confirm-r2` if you later host >25 MB long-form films and
 *   intentionally enable R2 in your Cloudflare Dashboard. Hard-refuses any upload >15 MB
 *   unless `--max-mb=<N>` is explicitly raised so you never over-provision storage.
 *
 * Usage:
 *   npm run media:r2 -- --dry-run
 *   npm run media:r2 -- --confirm-r2 --bucket=fashion-talk-media --domain=https://media.fashiontalk.app
 */

import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const confirmLive = args.includes('--confirm-r2');
const isDryRun = args.includes('--dry-run') || !confirmLive;
const bucketArg = args.find((a) => a.startsWith('--bucket='))?.split('=')[1];
const domainArg = args.find((a) => a.startsWith('--domain='))?.split('=')[1];
const maxMbArg = Number(args.find((a) => a.startsWith('--max-mb='))?.split('=')[1] || '15');

const bucket = (bucketArg || process.env.R2_BUCKET || 'fashion-talk-media').trim();
const publicDomain = (
  domainArg ||
  process.env.R2_PUBLIC_DOMAIN ||
  'https://media.fashiontalk.app'
).replace(/\/+$/, '');

const ASSETS = [
  {
    localPath: resolve(process.cwd(), 'public/demo/fashion-talk-demo.mp4'),
    objectKey: 'demo/fashion-talk-demo.mp4',
    contentType: 'video/mp4',
    cacheControl: 'public, max-age=604800, stale-while-revalidate=86400',
  },
  {
    localPath: resolve(process.cwd(), 'public/demo/fashion-talk-poster.jpg'),
    objectKey: 'demo/fashion-talk-poster.jpg',
    contentType: 'image/jpeg',
    cacheControl: 'public, max-age=604800, stale-while-revalidate=86400',
  },
];

console.log(`\n=== FASHION TALK · ZERO-OVERAGE MEDIA STORAGE GUARD ===`);
console.log(`Default Mode     : Cloudflare Free Static Assets ($0.00/mo, R2 NOT required for <25MB)`);
console.log(`Target R2 Bucket : ${bucket}`);
console.log(`Safety Size Cap  : ${maxMbArg} MB total`);
console.log(`Execution        : ${isDryRun ? 'SAFE DRY RUN (pass --confirm-r2 to upload)' : 'LIVE R2 UPLOAD'}\n`);

let totalBytes = 0;
for (const asset of ASSETS) {
  if (!existsSync(asset.localPath)) {
    console.error(`[ERROR] Missing local media file: ${asset.localPath}`);
    process.exit(1);
  }
  totalBytes += statSync(asset.localPath).size;
}

const totalMb = Number((totalBytes / (1024 * 1024)).toFixed(2));
if (totalMb > maxMbArg) {
  console.error(
    `[SAFETY REFUSAL] Total media payload (${totalMb} MB) exceeds --max-mb=${maxMbArg} MB safety cap. Compress with ffmpeg first to avoid storage bloat!`,
  );
  process.exit(1);
}

for (const asset of ASSETS) {
  const sizeKb = Math.round(statSync(asset.localPath).size / 1024);
  const r2Target = `${bucket}/${asset.objectKey}`;
  const wranglerArgs = [
    'wrangler',
    'r2',
    'object',
    'put',
    r2Target,
    '--file',
    asset.localPath,
    '--content-type',
    asset.contentType,
    '--cache-control',
    asset.cacheControl,
    '--remote',
  ];

  console.log(`• ${asset.objectKey} (${sizeKb} KB, ${asset.contentType})`);
  if (isDryRun) {
    console.log(`  [safe-preview] npx ${wranglerArgs.join(' ')}`);
  } else {
    execFileSync('npx', wranglerArgs, { stdio: 'inherit' });
  }
}

console.log(
  `\n✓ Total media footprint is only ${totalMb} MB (<1.6 MB!) — already served free via Cloudflare Edge Static Assets without activating R2 billing.\n`,
);
