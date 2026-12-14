#!/usr/bin/env node
/**
 * Fashion Talk — Founder Garment & Story Intake Validator / Seed Generator (`npm run intake:validate`)
 *
 * Validates a founder or studio JSON intake card and outputs:
 *   1. A ready-to-paste `FashionDesign` TypeScript entry for `src/data/seedGallery.ts`
 *   2. A ready-to-run `fashiontalk_publish_look` Open MCP JSON-RPC `curl` command
 *
 * Usage:
 *   npm run intake:validate -- docs/intake-examples/sample-founder-story-01.json
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const VALID_CATEGORIES = new Set([
  'trench',
  'blazer',
  'jacket',
  'dress',
  'coat',
  'shirt',
  'hoodie',
  'vest',
]);
const VALID_TEXTURES = new Set([
  'silk',
  'wool',
  'denim',
  'organza',
  'techwear',
  'leather',
  'linen',
  'knit',
]);
const VALID_LENGTHS = new Set(['cropped', 'hip', 'midi', 'maxi']);
const VALID_SILHOUETTES = new Set([
  'oversized',
  'tailored',
  'architectural',
  'draped',
  'cropped',
]);

const inputArg = process.argv[2] || 'docs/intake-examples/sample-founder-story-01.json';
const fullPath = resolve(process.cwd(), inputArg);

let card;
try {
  card = JSON.parse(readFileSync(fullPath, 'utf8'));
} catch (err) {
  console.error(`[ERROR] Could not parse JSON intake card at ${fullPath}:`, err.message);
  process.exit(1);
}

const errors = [];
if (!card.titleEn || typeof card.titleEn !== 'string') errors.push('Missing required "titleEn" string.');
if (!card.voiceQuote || typeof card.voiceQuote !== 'string') errors.push('Missing required "voiceQuote" story/inspiration.');
if (!card.authorHandle || typeof card.authorHandle !== 'string') errors.push('Missing required "authorHandle" (e.g. "@jayson_de_mars").');
if (!VALID_CATEGORIES.has(card.category)) {
  errors.push(`Invalid "category" (${card.category}). Must be one of: ${[...VALID_CATEGORIES].join(', ')}`);
}
if (!VALID_TEXTURES.has(card.primaryTexture)) {
  errors.push(`Invalid "primaryTexture" (${card.primaryTexture}). Must be one of: ${[...VALID_TEXTURES].join(', ')}`);
}
if (!VALID_LENGTHS.has(card.length)) {
  errors.push(`Invalid "length" (${card.length}). Must be one of: ${[...VALID_LENGTHS].join(', ')}`);
}
if (card.silhouette && !VALID_SILHOUETTES.has(card.silhouette)) {
  errors.push(`Invalid "silhouette" (${card.silhouette}). Must be one of: ${[...VALID_SILHOUETTES].join(', ')}`);
}
if (!/^#[0-9A-Fa-f]{6}$/.test(card.primaryHex || '')) {
  errors.push(`Invalid "primaryHex" (${card.primaryHex}). Expected 6-digit hex like "#1F3A3D".`);
}
const gsm = Number(card.weightGsm);
if (!Number.isFinite(gsm) || gsm < 45 || gsm > 680) {
  errors.push(`Invalid "weightGsm" (${card.weightGsm}). Expected number between 45 and 680.`);
}

if (errors.length > 0) {
  console.error(`\n[INVALID INTAKE CARD] ${inputArg}`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

const handle = card.authorHandle.startsWith('@') ? card.authorHandle : `@${card.authorHandle}`;
const slug =
  card.slug ||
  `ft-${card.titleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36)}`;

const generatedSeed = {
  id: `seed-${slug}`,
  slug,
  issueCode: card.issueCode || 'FT-NEW',
  title: card.titleZh || card.titleEn,
  titleEn: card.titleEn,
  voiceQuote: card.voiceQuote,
  authorHandle: handle,
  editorialIssue: card.editorialIssue || 'issue-01',
  backdropMood: card.backdropMood || 'paper',
  customImageUrl: card.imageUrl || undefined,
  backImageUrl: card.backImageUrl || undefined,
  detailImageUrl: card.detailImageUrl || undefined,
  dna: {
    category: card.category,
    silhouette: card.silhouette || 'architectural',
    collar: card.collar || 'mandarin',
    sleeves: card.sleeves || 'structured',
    length: card.length,
    primaryTexture: card.primaryTexture,
    palette: [
      {
        name: card.primaryColorNameZh || card.primaryColorNameEn || '主色',
        nameEn: card.primaryColorNameEn || 'Signature Tone',
        hex: card.primaryHex.toUpperCase(),
        role: 'primary',
      },
      {
        name: card.secondaryColorNameZh || '辅助中性色',
        nameEn: card.secondaryColorNameEn || 'Secondary Neutral',
        hex: (card.secondaryHex || '#8C8880').toUpperCase(),
        role: 'secondary',
      },
    ],
    fabrics: [
      {
        name: card.fabricNameZh || card.fabricNameEn || card.primaryTexture,
        nameEn: card.fabricNameEn || card.primaryTexture,
        percentage: 100,
        texture: card.primaryTexture,
        weightGsm: gsm,
      },
    ],
    details: Array.isArray(card.details) ? card.details : ['layered-panel'],
    styleTags: Array.isArray(card.styleTags) ? card.styleTags : ['Editorial', 'Indie Studio'],
    season: card.season || 'Trans-Seasonal',
    occasion: card.occasion || 'Gallery & Everyday Editorial',
    constructionNotes: Array.isArray(card.constructionNotes)
      ? card.constructionNotes
      : [card.voiceQuote],
    stylingNotes: card.stylingNotes || 'Pair with clean architectural footwear and minimal accessories.',
    imagePrompt:
      card.imagePrompt ||
      `Editorial 3:4 full-length fashion lookbook photograph of ${card.titleEn}, ${card.primaryColorNameEn || ''} (${card.primaryHex}), ${card.fabricNameEn || card.primaryTexture} ${gsm}gsm --ar 3:4`,
  },
};

console.log(`\n✓ Intake Card Validated: "${card.titleEn}" (${handle} · ${gsm} gsm · ${slug})\n`);
console.log(`--- 1. Ready-to-Paste FashionDesign Seed JSON ---`);
console.log(JSON.stringify(generatedSeed, null, 2));

const mcpPayload = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: {
    name: 'fashiontalk_publish_look',
    arguments: {
      titleEn: card.titleEn,
      titleZh: card.titleZh || card.titleEn,
      voiceQuote: card.voiceQuote,
      category: card.category,
      silhouette: card.silhouette || 'architectural',
      primaryHex: card.primaryHex.toUpperCase(),
      primaryColorName: card.primaryColorNameEn || 'Signature Tone',
      fabricName: card.fabricNameEn || card.primaryTexture,
      texture: card.primaryTexture,
      customImageUrl: card.imageUrl || undefined,
      moodNote: card.behindTheSeam || undefined,
    },
  },
});

console.log(`\n--- 2. Ready-to-Run Open MCP Publish Command ---`);
console.log(
  `curl -s https://staging.fashiontalk.app/api/mcp \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer $FT_STUDIO_KEY" \\\n  -d '${mcpPayload}'\n`,
);
