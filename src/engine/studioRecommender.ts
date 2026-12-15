import { pick } from '../data/i18n';
import {
  DesignerDirectoryEntry,
  FashionDesign,
  Locale,
  UserFitProfile,
} from '../types/fashion';
import { evaluateGarmentFit, formatHeight } from './fitPhysics';

export type StudioDisciplineFilter =
  | 'all'
  | 'outerwear'
  | 'eastern'
  | 'draped'
  | 'tactile'
  | 'architectural';

export type VisualProvenanceKind =
  | 'studio_original'
  | 'curated_archive'
  | 'voice_remix'
  | 'ai_byok';

export interface VisualProvenanceInfo {
  kind: VisualProvenanceKind;
  label: string;
  detail: string;
}

export interface RecommendedStudio {
  designer: DesignerDirectoryEntry;
  looks: FashionDesign[];
  fitMatchAvg: number; // 0-100 deterministic fit compatibility on user's frame
  tasteAffinity: number; // 0-100 affinity with user's liked looks
  overallScore: number;
  discipline: Exclude<StudioDisciplineFilter, 'all'>;
  reasonLine: string;
  avgGsm: number;
  topFabricLabel: string;
}

/**
 * Classifies the honest origin/provenance of every look so visitors always know
 * whether an image is a real studio shoot, curated open archive, voice remix, or user AI render.
 */
export function getVisualProvenance(design: FashionDesign, locale: Locale): VisualProvenanceInfo {
  if (design.remixedFrom) {
    const verSuffix = design.versions.length > 1 ? ` · v${design.versions.length}` : '';
    return {
      kind: 'voice_remix',
      label: pick(locale, {
        en: `Voice Remix${verSuffix} · ${design.remixedFrom.authorHandle}`,
        es: `Versión Voz${verSuffix} · ${design.remixedFrom.authorHandle}`,
        zh: `语音改款${verSuffix} · ${design.remixedFrom.authorHandle}`,
      }),
      detail: pick(locale, {
        en: `Spoken adaptation preserving silhouette lineage from ${design.remixedFrom.title}.`,
        es: `Adaptación por voz manteniendo el linaje de ${design.remixedFrom.title}.`,
        zh: `基于原作「${design.remixedFrom.title}」的语音二创改版。`,
      }),
    };
  }

  const isRootCuratedSeedLook = Boolean(
    design.customImageUrl && /^\/looks\/[^/]+\.jpg$/.test(design.customImageUrl),
  );
  if (design.customImageUrl && !isRootCuratedSeedLook) {
    const isDataOrUpload = design.customImageUrl.startsWith('data:') || design.isCloudSynced;
    return isDataOrUpload
      ? {
          kind: 'studio_original',
          label: pick(locale, {
            en: 'Studio Original Shoot',
            es: 'Fotografía de Estudio',
            zh: '工作室实拍原图',
          }),
          detail: pick(locale, {
            en: `Published directly by ${design.authorHandle}.`,
            es: `Publicado directamente por ${design.authorHandle}.`,
            zh: `由 ${design.authorHandle} 直接上传发布。`,
          }),
        }
      : {
          kind: 'ai_byok',
          label: pick(locale, {
            en: 'Creator AI Render',
            es: 'Render IA del Creador',
            zh: '创作者自带 AI 生图',
          }),
          detail: pick(locale, {
            en: 'Rendered using the creator’s own AI model.',
            es: 'Generado con el modelo IA propio del creador.',
            zh: '使用创作者个人 AI 算力生成。',
          }),
        };
  }

  if (design.versions.length > 1) {
    return {
      kind: 'voice_remix',
      label: pick(locale, {
        en: `Voice Direction · v${design.versions.length}`,
        es: `Dirección por Voz · v${design.versions.length}`,
        zh: `语音改款草稿 · v${design.versions.length}`,
      }),
      detail: pick(locale, {
        en: 'Live color & drape direction — upload a studio photo or paste ⌘V anytime.',
        es: 'Dirección en vivo — sube tu foto real o pega con ⌘V cuando quieras.',
        zh: '实时色彩与面料调校——随时可上传实拍或按 ⌘V 贴入成图。',
      }),
    };
  }

  return {
    kind: 'curated_archive',
    label: pick(locale, {
      en: 'Curated Studio Archive',
      es: 'Archivo Curado',
      zh: '策展开放档案',
    }),
    detail: pick(locale, {
      en: 'Open reference look with full deterministic Fit Physics & remixable pattern.',
      es: 'Referencia abierta con física de ajuste determinista y patrón editable.',
      zh: '开放参考样衣，含完整确定性身形物理与可改款版型。',
    }),
  };
}

function classifyStudioDiscipline(
  designer: DesignerDirectoryEntry,
  looks: FashionDesign[],
): Exclude<StudioDisciplineFilter, 'all'> {
  const hay = `${designer.specialty} ${designer.bio} ${looks
    .map((l) => `${l.title} ${l.titleEn} ${l.dna.category} ${l.dna.primaryTexture} ${l.dna.styleTags.join(' ')}`)
    .join(' ')}`.toLowerCase();

  if (/(song|eastern|oriental|新中式|东方|mandarin)/.test(hay)) return 'eastern';
  if (/(organza|dress|draped|sheer|gown|欧根纱|长裙|薄纱)/.test(hay)) return 'draped';
  if (/(knit|linen|cashmere|denim|亚麻|针织|羊绒|丹宁)/.test(hay)) return 'tactile';
  if (/(puffer|origami|architect|sculpt|techwear|折纸|建筑|机能|雕塑)/.test(hay))
    return 'architectural';
  return 'outerwear';
}

/**
 * Deterministic Zero-Token Personalized Studio Recommendation Engine:
 * Ranks independent studios by real fit compatibility on the user's height/frame,
 * aesthetic affinity with their saved looks, and studio craft richness.
 * Automatically separates active lookbook studios from newly joined 0-look accounts.
 */
export function rankRecommendedStudios(params: {
  designers: DesignerDirectoryEntry[];
  allLooks: FashionDesign[];
  likedIds: Set<string>;
  fitProfile: UserFitProfile;
  locale: Locale;
  discipline?: StudioDisciplineFilter;
  onlyBespoke?: boolean;
  onlyAiLinked?: boolean;
}): {
  featured: RecommendedStudio | null;
  curated: RecommendedStudio[];
  emerging: DesignerDirectoryEntry[];
} {
  const {
    designers,
    allLooks,
    likedIds,
    fitProfile,
    locale,
    discipline = 'all',
    onlyBespoke = false,
    onlyAiLinked = false,
  } = params;

  // Build user taste signature from liked looks
  const likedLooks = allLooks.filter((l) => likedIds.has(l.slug || l.id));
  const likedTextures = new Set(likedLooks.map((l) => l.dna.primaryTexture));
  const likedSilhouettes = new Set(likedLooks.map((l) => l.dna.silhouette));
  const likedTags = new Set(likedLooks.flatMap((l) => l.dna.styleTags.map((t) => t.toLowerCase())));

  // Group all looks by studio handle
  const looksByHandle = new Map<string, FashionDesign[]>();
  for (const look of allLooks) {
    const h = look.authorHandle.replace(/^@+/, '').toLowerCase();
    const list = looksByHandle.get(h) || [];
    list.push(look);
    looksByHandle.set(h, list);
  }

  const activeScored: RecommendedStudio[] = [];
  const emerging: DesignerDirectoryEntry[] = [];

  for (const designer of designers) {
    const handle = designer.handle.toLowerCase();
    const studioLooks = looksByHandle.get(handle) || [];
    const hasVisuals =
      studioLooks.length > 0 ||
      designer.lookCount > 0 ||
      Boolean(designer.previews.some((p) => Boolean(p.imageUrl)));

    if (!hasVisuals) {
      emerging.push(designer);
      continue;
    }

    const studioDiscipline = classifyStudioDiscipline(designer, studioLooks);
    if (discipline !== 'all' && studioDiscipline !== discipline) continue;
    if (onlyBespoke && !designer.availableForWork) continue;
    if (onlyAiLinked && !designer.mcpConnected) continue;

    // 1. Real Fit Physics compatibility across this studio's garments for the user's height & build
    let fitMatchAvg = 84;
    if (studioLooks.length > 0) {
      const scores = studioLooks.map((l) => evaluateGarmentFit(l, fitProfile, locale).confidenceScore);
      fitMatchAvg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    }

    // 2. Aesthetic affinity with user's liked looks
    let tasteAffinity = 68;
    if (likedLooks.length > 0 && studioLooks.length > 0) {
      let hits = 0;
      for (const l of studioLooks) {
        if (likedTextures.has(l.dna.primaryTexture)) hits += 14;
        if (likedSilhouettes.has(l.dna.silhouette)) hits += 10;
        for (const tag of l.dna.styleTags) {
          if (likedTags.has(tag.toLowerCase())) hits += 6;
        }
      }
      tasteAffinity = Math.min(99, 64 + Math.round(hits / studioLooks.length));
    }

    // 3. Craft richness & studio readiness bonus
    const commissionBonus = designer.availableForWork ? 5 : 0;
    const aiBonus = designer.mcpConnected ? 3 : 0;
    const popularityBonus = Math.min(8, Math.round(Math.log10(Math.max(1, designer.totalLikes) + 1) * 3));
    const overallScore = Math.round(
      fitMatchAvg * 0.55 + tasteAffinity * 0.35 + commissionBonus + aiBonus + popularityBonus,
    );

    const avgGsm =
      studioLooks.length > 0
        ? Math.round(
            studioLooks.reduce((sum, l) => sum + (l.dna.fabrics[0]?.weightGsm ?? 240), 0) /
              studioLooks.length,
          )
        : 240;

    const topFabric = studioLooks[0]?.dna.fabrics[0];
    const topFabricLabel = topFabric
      ? locale === 'zh'
        ? topFabric.name
        : topFabric.nameEn
      : designer.specialty;

    const heightLabel = formatHeight(fitProfile.heightCm, fitProfile.unit);
    let reasonLine: string;
    if (likedLooks.length > 0 && tasteAffinity >= 80) {
      reasonLine = pick(locale, {
        en: `Matches your saved silhouettes · ${fitMatchAvg}% fit compatibility on ${heightLabel}`,
        es: `Afín a tus siluetas guardadas · ${fitMatchAvg}% de ajuste en ${heightLabel}`,
        zh: `贴合你收藏的审美偏好 · ${heightLabel} 身形适配度 ${fitMatchAvg}%`,
      });
    } else if (fitMatchAvg >= 88) {
      reasonLine = pick(locale, {
        en: `${fitMatchAvg}% natural proportion match for ${heightLabel} · ${topFabricLabel}`,
        es: `${fitMatchAvg}% de proporción natural para ${heightLabel} · ${topFabricLabel}`,
        zh: `${heightLabel} 实穿比例高度契合（${fitMatchAvg}%）· ${topFabricLabel}`,
      });
    } else if (designer.availableForWork) {
      reasonLine = pick(locale, {
        en: `Open for bespoke hem & shoulder tailoring · ${designer.location}`,
        es: `Abierto a ajustes a medida de largo y hombros · ${designer.location}`,
        zh: `开放身形定制与衣长微调 · ${designer.location}`,
      });
    } else {
      reasonLine = `${designer.specialty} · ${designer.location}`;
    }

    activeScored.push({
      designer,
      looks: studioLooks,
      fitMatchAvg,
      tasteAffinity,
      overallScore,
      discipline: studioDiscipline,
      reasonLine,
      avgGsm,
      topFabricLabel,
    });
  }

  activeScored.sort((a, b) => b.overallScore - a.overallScore);

  const featured = activeScored[0] ?? null;
  const curated = featured ? activeScored.slice(1) : [];

  return { featured, curated, emerging };
}
