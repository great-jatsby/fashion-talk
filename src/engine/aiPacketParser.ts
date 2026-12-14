import { pick } from '../data/i18n';
import {
  CollarStyle,
  CraftDetail,
  FabricTexture,
  FashionDesign,
  GarmentCategory,
  GarmentDNA,
  GarmentLength,
  Locale,
  SilhouetteFit,
  SleeveStyle,
} from '../types/fashion';
import { buildImagePromptFromDNA, createBlankDNA, parseVoiceDesign } from './fashionNlu';
import { decodeDesignFromInput } from './shareCodec';

export interface GarmentDiffEntry {
  field: string;
  fieldLabel: string;
  before: string;
  after: string;
  kind: 'changed' | 'added' | 'removed';
}

export interface ParsedAiPacketResult {
  design: FashionDesign;
  sourceKind: 'garment_dna_json' | 'share_link' | 'ai_prose';
  extractedSummary: string[];
}

export interface AiDemoPacket {
  id: string;
  agentLabel: string;
  title: string;
  payload: string;
}

export const AI_DEMO_PACKETS: AiDemoPacket[] = [
  {
    id: 'claude-json',
    agentLabel: 'Claude · Garment DNA v2 JSON',
    title: 'Kyoto Rain Silk Trench',
    payload: JSON.stringify(
      {
        schema: 'fashion-talk/garment-dna/v2',
        titleEn: 'Kyoto Rain Ink Silk Trench',
        titleZh: '京都雨夜墨青真丝风衣',
        voiceQuote:
          'Translucent ink-teal mulberry silk midi trench with Song mandarin collar, aged brass frog closures, and ankle-grazing draped waist belt.',
        dna: {
          category: 'trench',
          silhouette: 'oversized',
          collar: 'mandarin',
          sleeves: 'wide',
          length: 'midi',
          primaryTexture: 'silk',
          palette: [
            { name: '雨夜墨青', nameEn: 'Rain Ink Teal', hex: '#1E3A3A', role: 'primary' },
            { name: '青灰雾色', nameEn: 'Celadon Mist', hex: '#8FA6A3', role: 'secondary' },
            { name: '古铜微金', nameEn: 'Aged Brass', hex: '#AD824B', role: 'accent' },
          ],
          fabrics: [
            { name: '重磅哑光桑蚕丝', nameEn: 'Heavy Matte Mulberry Silk', percentage: 75, texture: 'silk', weightGsm: 235 },
            { name: '轻质真丝欧根纱', nameEn: 'Sheer Silk Organza', percentage: 25, texture: 'organza', weightGsm: 70 },
          ],
          details: ['frog-buttons', 'belt', 'asymmetric-hem'],
          styleTags: ['Neo-Eastern', 'Open DNA', 'Rain Silk'],
          season: 'SS / Transitional',
          occasion: 'Gallery · Rainy City',
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'chatgpt-prose',
    agentLabel: 'ChatGPT · Natural Language Brief',
    title: 'Sculpted Warm Oat Blazer',
    payload: `Here is your architectural autumn tailoring concept:
Title: Sculpted Limestone Oat Wool Blazer
Brief: Tailored warm oat double-faced wool cashmere blazer with sharp architectural peak lapel, structured shoulders, clean hip-length silhouette, and subtle bone-ivory horn buttons (#D8CEBD, #634A38, #EAE5DA). Designed for 162cm proportions so it elongates without overwhelming the waist.`,
  },
  {
    id: 'cursor-agent',
    agentLabel: 'Cursor Agent · Couture Gown JSON',
    title: 'Origami Crimson Pleat Gown',
    payload: JSON.stringify(
      {
        schema: 'fashion-talk/garment-dna/v2',
        titleEn: 'Refracted Crimson Origami Pleat Gown',
        titleZh: '折射绯红折纸压褶礼服长裙',
        voiceQuote:
          'Sleeveless glazed crimson silk-organza maxi dress with asymmetric draped neckline, radial origami micro-pleats, and restrained waist cutout.',
        dna: {
          category: 'dress',
          silhouette: 'architectural',
          collar: 'asymmetric',
          sleeves: 'sleeveless',
          length: 'maxi',
          primaryTexture: 'organza',
          palette: [
            { name: '釉面绯红', nameEn: 'Glazed Crimson', hex: '#8F2429', role: 'primary' },
            { name: '深酒勃艮第', nameEn: 'Deep Burgundy', hex: '#471217', role: 'secondary' },
            { name: '暖象牙白', nameEn: 'Warm Ivory', hex: '#EAE2D3', role: 'accent' },
          ],
          fabrics: [
            { name: '光泽真丝欧根纱', nameEn: 'Luminous Silk Organza', percentage: 65, texture: 'organza', weightGsm: 95 },
            { name: '重磅哑光桑蚕丝', nameEn: 'Heavy Matte Mulberry Silk', percentage: 35, texture: 'silk', weightGsm: 220 },
          ],
          details: ['pleats', 'cutout', 'asymmetric-hem'],
          styleTags: ['Origami Couture', 'Evening', 'Open DNA'],
          season: 'AW / Evening',
          occasion: 'Exhibition · Couture Salon',
        },
      },
      null,
      2,
    ),
  },
];

const VALID_CATEGORIES = new Set<GarmentCategory>([
  'trench', 'blazer', 'jacket', 'dress', 'coat', 'shirt', 'hoodie', 'vest',
]);
const VALID_SILHOUETTES = new Set<SilhouetteFit>([
  'oversized', 'tailored', 'architectural', 'draped', 'cropped',
]);
const VALID_COLLARS = new Set<CollarStyle>([
  'mandarin', 'lapel', 'asymmetric', 'hooded', 'funnel', 'v-neck', 'crew',
]);
const VALID_SLEEVES = new Set<SleeveStyle>([
  'wide', 'structured', 'raglan', 'bell', 'sleeveless', 'fitted',
]);
const VALID_LENGTHS = new Set<GarmentLength>(['cropped', 'hip', 'midi', 'maxi']);
const VALID_TEXTURES = new Set<FabricTexture>([
  'silk', 'wool', 'denim', 'organza', 'techwear', 'leather', 'linen', 'knit',
]);
const VALID_DETAILS = new Set<CraftDetail>([
  'frog-buttons', 'zipper', 'belt', 'pleats', 'cargo-pockets',
  'asymmetric-hem', 'layered-panel', 'embroidery', 'cutout', 'raw-edge',
]);

function extractJsonBlock(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Universal $0-cost AI Packet Materializer:
 * Accepts raw Garment DNA v2 JSON (from Claude/Cursor/MCP), a Fashion Talk share link,
 * OR plain natural-language outfit prose from ChatGPT/Gemini and materializes a live
 * interactive FashionDesign with Flat Sketch, Cut-Sheet, BOM & Fit Physics.
 */
export function parseAiPacketToDesign(
  rawInput: string,
  authorHandle: string,
  locale: Locale,
): ParsedAiPacketResult | null {
  const clean = rawInput.trim();
  if (!clean) return null;

  const nowDate = new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const issueCode = `FT-AI${Math.floor(10 + Math.random() * 89)}`;

  // 1. Check if it's an encoded Fashion Talk share link / #look=
  const decodedShare = decodeDesignFromInput(clean);
  if (decodedShare) {
    return {
      design: {
        ...decodedShare,
        id: `ai-import-${Date.now()}`,
        published: false,
      },
      sourceKind: 'share_link',
      extractedSummary: [
        `Decoded Fashion Talk share packet (${decodedShare.issueCode})`,
        `${decodedShare.dna.category} · ${decodedShare.dna.primaryTexture}`,
      ],
    };
  }

  // 2. Check if it contains structured Garment DNA JSON
  const obj = extractJsonBlock(clean);
  if (obj && (obj.dna || obj.category || obj.titleEn)) {
    const base = createBlankDNA();
    const rawDna = (obj.dna && typeof obj.dna === 'object' ? obj.dna : obj) as Record<string, unknown>;

    const category = VALID_CATEGORIES.has(rawDna.category as GarmentCategory)
      ? (rawDna.category as GarmentCategory)
      : base.category;
    const silhouette = VALID_SILHOUETTES.has(rawDna.silhouette as SilhouetteFit)
      ? (rawDna.silhouette as SilhouetteFit)
      : base.silhouette;
    const collar = VALID_COLLARS.has(rawDna.collar as CollarStyle)
      ? (rawDna.collar as CollarStyle)
      : base.collar;
    const sleeves = VALID_SLEEVES.has(rawDna.sleeves as SleeveStyle)
      ? (rawDna.sleeves as SleeveStyle)
      : base.sleeves;
    const length = VALID_LENGTHS.has(rawDna.length as GarmentLength)
      ? (rawDna.length as GarmentLength)
      : base.length;
    const primaryTexture = VALID_TEXTURES.has(rawDna.primaryTexture as FabricTexture)
      ? (rawDna.primaryTexture as FabricTexture)
      : base.primaryTexture;

    const palette =
      Array.isArray(rawDna.palette) && rawDna.palette.length > 0
        ? rawDna.palette.slice(0, 3).map((sw: Record<string, unknown>, idx: number) => ({
            name: String(sw.name || sw.nameEn || `Color ${idx + 1}`),
            nameEn: String(sw.nameEn || sw.name || `Color ${idx + 1}`),
            hex:
              typeof sw.hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(sw.hex)
                ? sw.hex.toUpperCase()
                : base.palette[idx]?.hex || '#1E3A3A',
            role: (idx === 0 ? 'primary' : idx === 1 ? 'secondary' : 'accent') as
              | 'primary'
              | 'secondary'
              | 'accent',
          }))
        : base.palette;

    const fabrics =
      Array.isArray(rawDna.fabrics) && rawDna.fabrics.length > 0
        ? rawDna.fabrics.slice(0, 3).map((f: Record<string, unknown>) => ({
            name: String(f.name || f.nameEn || 'Atelier Textile'),
            nameEn: String(f.nameEn || f.name || 'Atelier Textile'),
            percentage: Number(f.percentage) || 100,
            texture: VALID_TEXTURES.has(f.texture as FabricTexture)
              ? (f.texture as FabricTexture)
              : primaryTexture,
            weightGsm: Number(f.weightGsm) || 220,
          }))
        : base.fabrics;

    const details = Array.isArray(rawDna.details)
      ? (rawDna.details.filter((d) => VALID_DETAILS.has(d as CraftDetail)) as CraftDetail[])
      : base.details;

    const titleEn = String(obj.titleEn || obj.title || `AI ${silhouette} ${category}`).slice(0, 80);
    const titleZh = String(obj.titleZh || obj.title || titleEn).slice(0, 64);
    const voiceQuote = String(
      obj.voiceQuote ||
        obj.brief ||
        obj.description ||
        `${titleEn} — materialized via Open Garment DNA v2 protocol.`,
    ).slice(0, 360);

    const dna: GarmentDNA = {
      ...base,
      category,
      silhouette,
      collar,
      sleeves,
      length,
      primaryTexture,
      palette,
      fabrics,
      details: details.length > 0 ? details : base.details,
      styleTags: Array.isArray(rawDna.styleTags)
        ? rawDna.styleTags.map(String).slice(0, 5)
        : ['Open Garment DNA', category],
      season: typeof rawDna.season === 'string' ? rawDna.season : base.season,
      occasion: typeof rawDna.occasion === 'string' ? rawDna.occasion : base.occasion,
      imagePrompt: buildImagePromptFromDNA({ ...base, category, silhouette, collar, sleeves, length, primaryTexture, palette, fabrics, details }, voiceQuote),
    };

    const customImg =
      typeof obj.customImageUrl === 'string' && /^https?:\/\//i.test(obj.customImageUrl)
        ? obj.customImageUrl
        : undefined;

    const design: FashionDesign = {
      id: `ai-json-${Date.now()}`,
      issueCode,
      title: titleZh,
      titleEn,
      voiceQuote,
      authorHandle: authorHandle || '@atelier_guest',
      dna,
      turns: [
        { id: `ai-u-${Date.now()}`, role: 'user', text: voiceQuote, timestamp: nowTime },
      ],
      versions: [
        {
          version: 1,
          label: 'AI DNA v1',
          title: titleZh,
          titleEn,
          promptQuote: voiceQuote,
          dna: structuredClone(dna),
          createdAt: nowTime,
        },
      ],
      customImageUrl: customImg,
      likes: 1,
      remixes: 0,
      createdAt: nowDate,
      published: false,
    };

    return {
      design,
      sourceKind: 'garment_dna_json',
      extractedSummary: [
        `Schema: Garment DNA v2`,
        `${category.toUpperCase()} · ${silhouette} · ${fabrics[0]?.weightGsm ?? 220} gsm`,
        `${palette.length} swatches · ${details.length} craft details`,
      ],
    };
  }

  // 3. Natural-language AI prose (ChatGPT / Claude / Gemini conversation paste)
  const titleMatch = clean.match(/(?:title|name|名称|标题)\s*[:：]\s*([^\n]+)/i);
  const hexMatches = Array.from(new Set(clean.match(/#[0-9a-fA-F]{6}\b/g) || [])).slice(0, 3);
  const parsed = parseVoiceDesign(clean, null, locale);

  if (hexMatches.length > 0) {
    parsed.dna.palette = hexMatches.map((hex, idx) => ({
      name: parsed.dna.palette[idx]?.name || `AI 色卡 ${idx + 1}`,
      nameEn: parsed.dna.palette[idx]?.nameEn || `AI Swatch ${idx + 1}`,
      hex: hex.toUpperCase(),
      role: idx === 0 ? 'primary' : idx === 1 ? 'secondary' : 'accent',
    }));
  }

  const resolvedTitleEn = titleMatch ? titleMatch[1].trim().slice(0, 72) : parsed.titleEn;
  const resolvedTitleZh = titleMatch ? titleMatch[1].trim().slice(0, 64) : parsed.title;
  const rawQuote = clean.replace(/^[\s\S]*?(?:brief|description|描述)\s*[:：]\s*/i, '').trim();
  const conciseQuote =
    rawQuote.length > 260 ? rawQuote.slice(0, 260).replace(/\s+\S*$/, '') + '…' : rawQuote;

  const design: FashionDesign = {
    id: `ai-prose-${Date.now()}`,
    issueCode,
    title: resolvedTitleZh,
    titleEn: resolvedTitleEn,
    voiceQuote: conciseQuote || clean.slice(0, 240),
    authorHandle: authorHandle || '@atelier_guest',
    dna: parsed.dna,
    turns: [
      { id: `ai-p-${Date.now()}`, role: 'user', text: conciseQuote || clean.slice(0, 240), timestamp: nowTime },
    ],
    versions: [
      {
        version: 1,
        label: 'AI Brief v1',
        title: resolvedTitleZh,
        titleEn: resolvedTitleEn,
        promptQuote: conciseQuote || clean.slice(0, 240),
        dna: structuredClone(parsed.dna),
        createdAt: nowTime,
      },
    ],
    likes: 1,
    remixes: 0,
    createdAt: nowDate,
    published: false,
  };

  return {
    design,
    sourceKind: 'ai_prose',
    extractedSummary: [
      `Parsed AI natural-language brief`,
      `${parsed.dna.category} · ${parsed.dna.silhouette} · ${parsed.dna.primaryTexture}`,
      hexMatches.length > 0 ? `Extracted ${hexMatches.length} hex colorways` : `Auto-mapped atelier colorway`,
    ],
  };
}

/**
 * Computes a GitHub-style Visual Garment DNA Diff between two garment versions (e.g. v1 -> v2 or Original -> Fork).
 */
export function computeGarmentDiff(
  baseDna: GarmentDNA,
  nextDna: GarmentDNA,
  locale: Locale,
): GarmentDiffEntry[] {
  const diffs: GarmentDiffEntry[] = [];

  const scalarChecks: Array<{
    field: keyof GarmentDNA;
    label: string;
    before: string;
    after: string;
  }> = [
    {
      field: 'category',
      label: pick(locale, { en: 'Category', es: 'Categoría', zh: '品类' }),
      before: baseDna.category,
      after: nextDna.category,
    },
    {
      field: 'silhouette',
      label: pick(locale, { en: 'Silhouette', es: 'Silueta', zh: '廓形' }),
      before: baseDna.silhouette,
      after: nextDna.silhouette,
    },
    {
      field: 'collar',
      label: pick(locale, { en: 'Collar', es: 'Cuello', zh: '领型' }),
      before: baseDna.collar,
      after: nextDna.collar,
    },
    {
      field: 'length',
      label: pick(locale, { en: 'Length', es: 'Largo', zh: '衣长' }),
      before: baseDna.length,
      after: nextDna.length,
    },
    {
      field: 'primaryTexture',
      label: pick(locale, { en: 'Primary Fabric', es: 'Tejido', zh: '主面料' }),
      before: `${baseDna.fabrics[0]?.nameEn || baseDna.primaryTexture} (${baseDna.fabrics[0]?.weightGsm ?? 220}gsm)`,
      after: `${nextDna.fabrics[0]?.nameEn || nextDna.primaryTexture} (${nextDna.fabrics[0]?.weightGsm ?? 220}gsm)`,
    },
  ];

  for (const row of scalarChecks) {
    if (row.before !== row.after) {
      diffs.push({
        field: String(row.field),
        fieldLabel: row.label,
        before: row.before,
        after: row.after,
        kind: 'changed',
      });
    }
  }

  const baseHex = baseDna.palette[0]?.hex || '';
  const nextHex = nextDna.palette[0]?.hex || '';
  if (baseHex.toLowerCase() !== nextHex.toLowerCase()) {
    diffs.push({
      field: 'palette',
      fieldLabel: pick(locale, { en: 'Primary Dye', es: 'Tono Principal', zh: '主色卡' }),
      before: `${baseDna.palette[0]?.nameEn || ''} ${baseHex}`.trim(),
      after: `${nextDna.palette[0]?.nameEn || ''} ${nextHex}`.trim(),
      kind: 'changed',
    });
  }

  const addedDetails = nextDna.details.filter((d) => !baseDna.details.includes(d));
  for (const d of addedDetails) {
    diffs.push({
      field: `detail:${d}`,
      fieldLabel: pick(locale, { en: 'Craft Detail', es: 'Detalle', zh: '新增工艺' }),
      before: '—',
      after: d,
      kind: 'added',
    });
  }

  const removedDetails = baseDna.details.filter((d) => !nextDna.details.includes(d));
  for (const d of removedDetails) {
    diffs.push({
      field: `detail:${d}`,
      fieldLabel: pick(locale, { en: 'Craft Detail', es: 'Detalle', zh: '移除工艺' }),
      before: d,
      after: '—',
      kind: 'removed',
    });
  }

  return diffs;
}
