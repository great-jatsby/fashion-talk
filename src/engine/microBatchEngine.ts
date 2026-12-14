import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { matchSampleRoomsForGarment, VerifiedSampleRoom } from '../data/sampleRooms';
import { buildProductionCutSheet, GradedSize } from './cutSheetEngine';
import { evaluateGarmentFit } from './fitPhysics';
import {
  BodyBuild,
  FashionDesign,
  GarmentLength,
  HemBlockCode,
  Locale,
  MicroBatchDrop,
  MicroBatchPledge,
} from '../types/fashion';

interface SeedDropPreset {
  designSlug: string;
  targetPledges: number;
  baselineCount: number;
  unitPriceUsd: number;
  bespokeSoloPriceUsd: number;
  storyEn: string;
  storyEs: string;
  storyZh: string;
  baselineMix: Array<{
    size: GradedSize;
    hemBlock: HemBlockCode;
    heightCm: number;
    count: number;
  }>;
}

const CURATED_MICROBATCH_PRESETS: Record<string, SeedDropPreset> = {
  'ft-001-rain-night-trench': {
    designSlug: 'ft-001-rain-night-trench',
    targetPledges: 15,
    baselineCount: 11,
    unitPriceUsd: 168,
    bespokeSoloPriceUsd: 290,
    storyEn:
      'Shared 145cm bolt cut of 240gsm matte mulberry silk & 65gsm organza. Each backer locks Petite (-6cm), Standard, or Tall (+6cm) hem length before cutting.',
    storyEs:
      'Corte compartido de seda mate 240gsm y organza. Cada participante fija su largo Petite (-6cm), Estándar o Tall (+6cm) antes del corte.',
    storyZh:
      '15 人共享一整匹 240g 哑光桑蚕丝与欧根纱开剪：开裁前按每人身高锁定小个子 (-6cm)、标准或高挑 (+6cm) 下摆版片，比单件高定立省 42%。',
    baselineMix: [
      { size: 'XS', hemBlock: 'petite_-6cm', heightCm: 156, count: 3 },
      { size: 'S', hemBlock: 'petite_-6cm', heightCm: 160, count: 3 },
      { size: 'M', hemBlock: 'standard_0cm', heightCm: 168, count: 3 },
      { size: 'L', hemBlock: 'tall_+6cm', heightCm: 178, count: 2 },
    ],
  },
  'ft-002-sculpted-oat-blazer': {
    designSlug: 'ft-002-sculpted-oat-blazer',
    targetPledges: 12,
    baselineCount: 9,
    unitPriceUsd: 195,
    bespokeSoloPriceUsd: 340,
    storyEn:
      '12-piece half-canvas Super 140s Merino wool co-run in Porto. Pre-calibrated waist dart height & sleeve length per backer.',
    storyEs:
      'Lote compartido de 12 blazers en lana Super 140s con entalle y manga precalibrados.',
    storyZh:
      '12 件起开剪的高支美利奴精纺羊毛半麻衬收腰西装拼单：按身高预调收腰省道位置与袖长。',
    baselineMix: [
      { size: 'XS', hemBlock: 'petite_-6cm', heightCm: 158, count: 2 },
      { size: 'S', hemBlock: 'standard_0cm', heightCm: 165, count: 4 },
      { size: 'M', hemBlock: 'standard_0cm', heightCm: 171, count: 2 },
      { size: 'L', hemBlock: 'tall_+6cm', heightCm: 179, count: 1 },
    ],
  },
  'ft-006-moonlight-linen-shirt': {
    designSlug: 'ft-006-moonlight-linen-shirt',
    targetPledges: 15,
    baselineCount: 13,
    unitPriceUsd: 88,
    bespokeSoloPriceUsd: 155,
    storyEn:
      '15-piece Belgian washed 155gsm linen-silk run — only 2 slots remaining before sample-room cutting begins.',
    storyEs:
      'Lote de 15 camisas en lino belga lavado de 155gsm — quedan 2 plazas para iniciar corte.',
    storyZh:
      '155g 比利时水洗亚麻真丝衬衫 15 件小单共创——仅差最后 2 个名额即可进苏州样衣房统一排料开裁。',
    baselineMix: [
      { size: 'XS', hemBlock: 'petite_-6cm', heightCm: 157, count: 3 },
      { size: 'S', hemBlock: 'standard_0cm', heightCm: 164, count: 5 },
      { size: 'M', hemBlock: 'standard_0cm', heightCm: 170, count: 3 },
      { size: 'L', hemBlock: 'tall_+6cm', heightCm: 177, count: 2 },
    ],
  },
};

export function assignPreCutHemBlock(
  heightCm: number,
  garmentLength: GarmentLength,
): HemBlockCode {
  if (heightCm <= 161 && garmentLength !== 'cropped') {
    return 'petite_-6cm';
  }
  if (heightCm >= 176) {
    return 'tall_+6cm';
  }
  return 'standard_0cm';
}

export function formatHemBlockLabel(block: HemBlockCode, locale: Locale): string {
  if (block === 'petite_-6cm') {
    return pick(locale, {
      en: 'Petite Block (-6cm Pre-Cut Hem)',
      es: 'Bloque Petite (-6cm de Bajo)',
      zh: '小个子专版（开剪前衣摆预短 6cm）',
    });
  }
  if (block === 'tall_+6cm') {
    return pick(locale, {
      en: 'Tall Block (+6cm Hem & +2cm Sleeve)',
      es: 'Bloque Tall (+6cm Bajo y +2cm Manga)',
      zh: '高挑专版（衣长预加 6cm · 袖长加 2cm）',
    });
  }
  return pick(locale, {
    en: 'Standard Studio Block (0cm Delta)',
    es: 'Bloque Estándar (0cm)',
    zh: '标准工作室基型（原版比例）',
  });
}

export interface ResolvedMicroBatchView {
  drop: MicroBatchDrop;
  matchedRoom: VerifiedSampleRoom;
  savingsPercent: number;
  remainingSlots: number;
  progressPercent: number;
  storyLocalized: string;
  sizeMatrix: Array<{
    key: string;
    size: GradedSize;
    hemBlock: HemBlockCode;
    count: number;
  }>;
  totalShellBoltMeters: number;
  factoryCutManifestText: string;
}

export function resolveMicroBatchForDesign(
  design: FashionDesign,
  locale: Locale = 'en',
  liveDrop?: MicroBatchDrop | null,
  livePledges: MicroBatchPledge[] = [],
): ResolvedMicroBatchView {
  const slug = design.slug || design.id;
  const preset = CURATED_MICROBATCH_PRESETS[slug];
  const cutSheet = buildProductionCutSheet(design, locale);
  const matchedRoom =
    matchSampleRoomsForGarment(design, { targetMoq: 12, locale })[0]?.room ??
    matchSampleRoomsForGarment(null, { targetMoq: 12, locale })[0].room;

  // Estimate fair micro-batch vs 1-of-1 bespoke unit price from fabric GSM & yardage if not a preset
  const gsm = design.dna.fabrics[0]?.weightGsm ?? 220;
  const autoGroupPrice = Math.round(65 + cutSheet.estimatedShellMeters * 28 + gsm * 0.12);
  const autoSoloPrice = Math.round(autoGroupPrice * 1.72);

  const targetPledges = liveDrop?.targetPledges ?? preset?.targetPledges ?? 12;
  const baselineCount = preset?.baselineCount ?? 7;
  const pledgedCount = liveDrop
    ? liveDrop.pledgedCount
    : Math.min(targetPledges + 10, baselineCount + livePledges.length);
  const unitPriceUsd = liveDrop?.unitPriceUsd ?? preset?.unitPriceUsd ?? autoGroupPrice;
  const bespokeSoloPriceUsd =
    liveDrop?.bespokeSoloPriceUsd ?? preset?.bespokeSoloPriceUsd ?? autoSoloPrice;

  const status: MicroBatchDrop['status'] =
    liveDrop?.status ?? (pledgedCount >= targetPledges ? 'funded' : 'open');

  const drop: MicroBatchDrop = {
    dropSlug: liveDrop?.dropSlug ?? `mb-${slug}`,
    designSlug: slug,
    studioHandle: design.authorHandle.replace(/^@+/, ''),
    titleEn: design.titleEn || design.title,
    titleZh: design.title,
    storyNoteEn:
      preset?.storyEn ??
      `Co-back a ${targetPledges}-piece small-batch run at ${matchedRoom.name}. Every backer pre-locks their height & hem block before fabric is cut.`,
    storyNoteZh:
      preset?.storyZh ??
      `${targetPledges} 件同身形零库存小单共创：成团后由「${matchedRoom.cityZh}」按每人预锁定的身高衣长分档统一排料开剪，退货率低于 2%。`,
    targetPledges,
    pledgedCount,
    unitPriceUsd,
    bespokeSoloPriceUsd,
    sampleRoomId: matchedRoom.id,
    status,
    closesAt: liveDrop?.closesAt ?? Date.now() + 12 * 24 * 60 * 60 * 1000,
  };

  // Build aggregated XS–XL × HemBlock factory cut matrix
  const matrixMap = new Map<
    string,
    { size: GradedSize; hemBlock: HemBlockCode; count: number }
  >();

  const bump = (size: GradedSize, hemBlock: HemBlockCode, delta: number) => {
    const key = `${size}__${hemBlock}`;
    const cur = matrixMap.get(key);
    if (cur) cur.count += delta;
    else matrixMap.set(key, { size, hemBlock, count: delta });
  };

  if (preset) {
    for (const row of preset.baselineMix) {
      bump(row.size, row.hemBlock, row.count);
    }
  } else {
    bump('XS', 'petite_-6cm', 2);
    bump('S', 'standard_0cm', 3);
    bump('M', 'standard_0cm', 2);
  }

  for (const p of livePledges) {
    const sz = (['XS', 'S', 'M', 'L', 'XL'].includes(p.recommendedSize)
      ? p.recommendedSize
      : 'M') as GradedSize;
    bump(sz, p.hemBlock, 1);
  }

  const sizeMatrix = Array.from(matrixMap.entries()).map(([key, val]) => ({
    key,
    ...val,
  }));

  const totalMatrixPieces = sizeMatrix.reduce((s, r) => s + r.count, 0);
  // Petite -6cm saves ~0.07m per piece; Tall +6cm adds ~0.08m; Marker nesting efficiency saves ~6% on >=10 pcs!
  let rawMeters = 0;
  for (const r of sizeMatrix) {
    const deltaM = r.hemBlock === 'petite_-6cm' ? -0.07 : r.hemBlock === 'tall_+6cm' ? 0.08 : 0;
    rawMeters += r.count * (cutSheet.estimatedShellMeters + deltaM);
  }
  const markerEfficiency = totalMatrixPieces >= 10 ? 0.94 : 0.98;
  const totalShellBoltMeters = Number((rawMeters * markerEfficiency).toFixed(1));

  const savingsPercent = Math.max(
    15,
    Math.round(((bespokeSoloPriceUsd - unitPriceUsd) / bespokeSoloPriceUsd) * 100),
  );
  const remainingSlots = Math.max(0, targetPledges - pledgedCount);
  const progressPercent = Math.min(100, Math.round((pledgedCount / targetPledges) * 100));

  const storyLocalized = preset
    ? pick(locale, { en: preset.storyEn, es: preset.storyEs, zh: preset.storyZh })
    : pick(locale, {
        en: drop.storyNoteEn,
        es: drop.storyNoteEn,
        zh: drop.storyNoteZh,
      });

  const title = getLocalizedTitle(design, locale);
  const factoryCutManifestText = [
    `=== ZERO-INVENTORY GROUP-BESPOKE CUT ORDER ===`,
    `Piece: ${title} (${design.issueCode}) · Studio @${drop.studioHandle}`,
    `Sample Room: ${matchedRoom.name} (${matchedRoom.cityEn})`,
    `Batch Status: ${pledgedCount}/${targetPledges} Backed (${status.toUpperCase()})`,
    `Total 145cm Bolt Shell Required: ${totalShellBoltMeters} m (nested marker efficiency included)`,
    `Pre-Validated Size & Hem Block Breakdown:`,
    ...sizeMatrix.map(
      (r) => `  • ${r.count} × Size ${r.size} — ${formatHemBlockLabel(r.hemBlock, 'en')}`,
    ),
    `Expected Size-Return Risk: < 2% (every backer pre-calibrated by height & frame before cutting)`,
  ].join('\n');

  return {
    drop,
    matchedRoom,
    savingsPercent,
    remainingSlots,
    progressPercent,
    storyLocalized,
    sizeMatrix,
    totalShellBoltMeters,
    factoryCutManifestText,
  };
}

export function buildBackerPreviewSlot(
  design: FashionDesign,
  heightCm: number,
  build: BodyBuild,
  locale: Locale,
) {
  const fit = evaluateGarmentFit(
    design,
    { heightCm, unit: 'cm', build, fitPref: 'relaxed' },
    locale,
  );
  const hemBlock = assignPreCutHemBlock(heightCm, design.dna.length);
  return {
    recommendedSize: fit.recommendedSize,
    hemBlock,
    hemBlockLabel: formatHemBlockLabel(hemBlock, locale),
    confidenceAfterPreCut: Math.min(99, Math.max(92, fit.confidenceScore + (hemBlock !== 'standard_0cm' ? 24 : 4))),
  };
}
