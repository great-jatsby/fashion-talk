import { CREATOR_CONFIG } from '../config/creator';
import { FashionDesign, Locale } from '../types/fashion';

/**
 * Dual-mode Share Codec:
 * 1. Published Convex looks -> clean permalink: https://fashiontalk.app/look/<slug>
 * 2. Local draft looks -> zero-backend URL Hash: #look=<base64url>
 */
interface CompactSharePayload {
  v: 1;
  t: string;
  te: string;
  q: string;
  a: string;
  ic: string;
  bm?: FashionDesign['backdropMood'];
  rf?: { id: string; slug?: string; title: string; authorHandle: string };
  dna: FashionDesign['dna'];
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64: string): string {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeDesignToShareHash(design: FashionDesign): string {
  const payload: CompactSharePayload = {
    v: 1,
    t: design.title,
    te: design.titleEn,
    q: design.voiceQuote,
    a: design.authorHandle,
    ic: design.issueCode,
    bm: design.backdropMood,
    rf: design.remixedFrom,
    dna: design.dna,
  };
  return `#look=${utf8ToBase64Url(JSON.stringify(payload))}`;
}

export function buildShareUrl(design: FashionDesign): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : CREATOR_CONFIG.canonicalOrigin;

  if (design.slug && design.isCloudSynced) {
    return `${origin}/look/${encodeURIComponent(design.slug)}`;
  }

  const basePath = typeof window !== 'undefined' ? window.location.pathname : '/';
  return `${origin}${basePath}${encodeDesignToShareHash(design)}`;
}

export function extractLookSlugFromInput(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/look\/([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  return null;
}

export function decodeDesignFromInput(input: string): FashionDesign | null {
  try {
    const trimmed = input.trim();
    const match = trimmed.match(/#?look=([A-Za-z0-9_-]+)/);
    const token = match ? match[1] : trimmed;
    const raw = base64UrlToUtf8(token);
    const parsed = JSON.parse(raw) as CompactSharePayload;
    if (!parsed || parsed.v !== 1 || !parsed.dna || typeof parsed.t !== 'string') return null;

    const now = new Date().toISOString().slice(0, 10);
    const resolvedTitle = parsed.t || parsed.te || 'Untitled Piece';
    return {
      id: `imported-${Date.now()}`,
      issueCode: parsed.ic || 'FT-SHARED',
      title: parsed.t,
      titleEn: parsed.te || resolvedTitle,
      voiceQuote: parsed.q || '',
      authorHandle: parsed.a || '@guest_designer',
      backdropMood: parsed.bm || 'paper',
      remixedFrom: parsed.rf,
      dna: parsed.dna,
      turns: [
        {
          id: `imp-u-${Date.now()}`,
          role: 'user',
          text: parsed.q || parsed.t,
          timestamp: now,
        },
      ],
      versions: [
        {
          version: 1,
          label: 'Imported Look',
          promptQuote: parsed.q || parsed.t,
          dna: parsed.dna,
          createdAt: now,
        },
      ],
      likes: 1,
      remixes: 0,
      createdAt: now,
      published: false,
    };
  } catch {
    return null;
  }
}

export function buildSocialCaption(design: FashionDesign, locale: Locale): string {
  const shareUrl = buildShareUrl(design);
  const fabric = design.dna.fabrics[0];
  if (locale === 'zh') {
    return `刚才用嘴随口讲了一件衣服，居然真的生成了高定版型和工艺单 ✨

【${design.title}】(${design.issueCode})
🎙️ 我的原声灵感：“${design.voiceQuote}”
🧵 核心面料：${fabric?.name ?? '定制面料'}（${fabric?.percentage ?? 100}% · ${fabric?.weightGsm ?? 220}gsm）
🎨 配色方案：${design.dna.palette.map((c) => c.name).join(' × ')}

这个公益小网站不用花钱也不用画画，张嘴就能创作还能接力改款 👉 ${shareUrl}

#FashionTalk #声织工坊 #用嘴设计衣服 #AI时尚设计 #独立开发`;
  }
  return `Just spoke a garment idea out loud and turned it into a couture silhouette + tech pack ✨

${design.titleEn} (${design.issueCode})
🎙️ Spoken brief: “${design.voiceQuote}”
🧵 Primary material: ${fabric?.nameEn ?? 'Couture blend'} (${fabric?.percentage ?? 100}%)
🎨 Palette: ${design.dna.palette.map((c) => c.nameEn).join(' × ')}

Free public-good voice fashion atelier — remix my piece by voice 👉 ${shareUrl}

#FashionTalk #VoiceDesign #FashionAtelier #WebCoding`;
}

export function buildTechPackMarkdown(design: FashionDesign): string {
  const { dna } = design;
  const colors = dna.palette
    .map((c) => `- **${c.name} / ${c.nameEn}**: \`${c.hex}\` (${c.role})`)
    .join('\n');
  const fabrics = dna.fabrics
    .map((f) => `- **${f.name} / ${f.nameEn}**: ${f.percentage}% (${f.weightGsm} gsm, ${f.texture})`)
    .join('\n');
  const notes = dna.constructionNotes.map((n, i) => `${i + 1}. ${n}`).join('\n');

  return `# ${design.title} (${design.titleEn})
> **Issue**: ${design.issueCode} · **Designer**: ${design.authorHandle}  
> **Spoken Brief**: “${design.voiceQuote}”

## 1. Core Silhouette DNA
- **Category**: ${dna.category}
- **Silhouette Fit**: ${dna.silhouette}
- **Length**: ${dna.length}
- **Collar**: ${dna.collar}
- **Sleeves**: ${dna.sleeves}
- **Season / Occasion**: ${dna.season} · ${dna.occasion}
- **Style Tags**: ${dna.styleTags.join(', ')}

## 2. Colorway Palette
${colors}

## 3. Bill of Materials (Fabrics)
${fabrics}

## 4. Construction & Craftsmanship Notes
${notes}

## 5. Styling Direction
${dna.stylingNotes}

## 6. AI Editorial Render Prompt (Midjourney / Flux / Gemini / 即梦)
\`\`\`text
${dna.imagePrompt}
\`\`\`

---
*Crafted with Fashion Talk (声织) · ${CREATOR_CONFIG.canonicalOrigin}*
`;
}

export function buildAgentSpecJson(design: FashionDesign): string {
  return JSON.stringify(
    {
      schema: 'fashion-talk/garment-dna/v2',
      protocol: 'fashion-talk/v1',
      license: 'CC-BY-4.0',
      slug: design.slug ?? null,
      issueCode: design.issueCode,
      title: design.title,
      titleEn: design.titleEn,
      authorHandle: design.authorHandle,
      voiceQuote: design.voiceQuote,
      backdropMood: design.backdropMood ?? 'paper',
      remixedFrom: design.remixedFrom ?? null,
      dna: design.dna,
    },
    null,
    2,
  );
}
