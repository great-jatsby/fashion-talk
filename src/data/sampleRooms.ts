import { CREATOR_CONFIG } from '../config/creator';
import { pick } from './i18n';
import { getLocalizedTitle } from './lookLocalization';
import { ProductionCutSheet } from '../engine/cutSheetEngine';
import {
  FabricTexture,
  FashionDesign,
  GarmentCategory,
  Locale,
} from '../types/fashion';

export type SampleRoomRegion = 'asia' | 'europe' | 'americas';

export interface VerifiedSampleRoom {
  id: string;
  name: string;
  cityEn: string;
  cityEs: string;
  cityZh: string;
  region: SampleRoomRegion;
  minMoq: number;
  batchRange: string;
  leadDaysEn: string;
  leadDaysZh: string;
  gsmRange: [number, number];
  specialties: FabricTexture[];
  categories: GarmentCategory[];
  cadFormats: string[];
  craftHighlightEn: string;
  craftHighlightEs: string;
  craftHighlightZh: string;
  sampleFeeUsd: string;
  contactChannel: string;
}

export const VERIFIED_SAMPLE_ROOMS: VerifiedSampleRoom[] = [
  {
    id: 'sr-suzhou-silk-atelier',
    name: 'Suzhou Wujiang Silk & Organza Pattern Lab',
    cityEn: 'Suzhou / Shanghai · China',
    cityEs: 'Suzhou / Shanghái · China',
    cityZh: '苏州盛泽 / 上海 · 高定丝绸样衣房',
    region: 'asia',
    minMoq: 1,
    batchRange: '1–25 pcs',
    leadDaysEn: '5–8 days 1st proto',
    leadDaysZh: '5–8 天出首版头样',
    gsmRange: [55, 290],
    specialties: ['silk', 'organza', 'linen'],
    categories: ['trench', 'dress', 'shirt'],
    cadFormats: ['CLO3D (.zprj)', 'ASTM/AAMA .DXF', 'ET CAD'],
    craftHighlightEn:
      'Micro-narrow French seams, 62gsm sheer organza bias binding, and handmade Song mandarin collars & frog knots.',
    craftHighlightEs:
      'Costura francesa fina, bies en organza de 62gsm y cuellos Mao artesanales.',
    craftHighlightZh:
      '专精真丝来去缝、62g 欧根纱极细滚边、宋代硬挺立领与纯手工斜向盘扣小单打版。',
    sampleFeeUsd: '$85 – $160 / proto',
    contactChannel: 'rfq-suzhou@fashiontalk.app (Open Spec Ready)',
  },
  {
    id: 'sr-seoul-seongsu-proto',
    name: 'Seongsu-dong Rapid Runway Sample Room',
    cityEn: 'Seongsu-dong, Seoul · Korea',
    cityEs: 'Seúl · Corea del Sur',
    cityZh: '首尔圣水洞 · 秀场快反打版工坊',
    region: 'asia',
    minMoq: 1,
    batchRange: '1–20 pcs',
    leadDaysEn: '4–7 days express toile',
    leadDaysZh: '4–7 天极速胚样/头样',
    gsmRange: [90, 540],
    specialties: ['leather', 'wool', 'techwear', 'silk'],
    categories: ['coat', 'blazer', 'jacket', 'dress'],
    cadFormats: ['CLO3D (.zprj)', 'Yuka CAD .DXF', 'PDF A0'],
    craftHighlightEn:
      '72-hour 1st muslin toile, architectural pagoda shoulders, heat-set origami pleating & vegetable-tanned lambskin.',
    craftHighlightEs:
      'Toile en 72 horas, hombros arquitectónicos, plisado origami y piel vegetal.',
    craftHighlightZh:
      '72 小时极速白坯试身，擅长建筑感宝塔肩、高温折纸压褶与植鞣羊皮大衣单件起做。',
    sampleFeeUsd: '$110 – $195 / proto',
    contactChannel: 'seongsu-lab@fashiontalk.app (Open Spec Ready)',
  },
  {
    id: 'sr-kojima-artisan-cut',
    name: 'Kojima & Kurashiki Heavyweight Sample Works',
    cityEn: 'Okayama / Tokyo · Japan',
    cityEs: 'Okayama / Tokio · Japón',
    cityZh: '冈山儿岛 / 东京 · 重磅丹宁与机能工坊',
    region: 'asia',
    minMoq: 5,
    batchRange: '5–30 pcs',
    leadDaysEn: '10–14 days',
    leadDaysZh: '10–14 天出样',
    gsmRange: [185, 560],
    specialties: ['denim', 'techwear', 'leather', 'wool'],
    categories: ['coat', 'jacket', 'trench', 'vest'],
    cadFormats: ['Toray Creacompo .DXF', 'CLO3D (.zprj)', 'PDF A0'],
    craftHighlightEn:
      'Union Special chain-stitching, upcycled 13oz–16oz selvedge patchwork, and seam-taped 3L waterproof shells.',
    craftHighlightEs:
      'Puntada de cadeneta Union Special, denim orillo 13oz–16oz y costuras termoselladas 3L.',
    craftHighlightZh:
      '配备古董链式车缝机与 3L 防水压胶设备，专攻 13oz+ 赤耳原牛拼贴与弯刀袖机能冲锋衣。',
    sampleFeeUsd: '$160 – $260 / proto',
    contactChannel: 'kojima-works@fashiontalk.app (Open Spec Ready)',
  },
  {
    id: 'sr-porto-tailored-form',
    name: 'Atelier Norte Tailoring & Knit Lab',
    cityEn: 'Porto / Guimarães · Portugal',
    cityEs: 'Oporto / Guimarães · Portugal',
    cityZh: '波尔图 · 欧洲精纺剪裁与粗针实验室',
    region: 'europe',
    minMoq: 10,
    batchRange: '10–40 pcs',
    leadDaysEn: '9–13 days',
    leadDaysZh: '9–13 天出样',
    gsmRange: [150, 480],
    specialties: ['wool', 'linen', 'knit'],
    categories: ['blazer', 'coat', 'shirt', 'hoodie'],
    cadFormats: ['Lectra Modaris .DXF', 'Gerber Accumark', 'CLO3D'],
    craftHighlightEn:
      'Half-canvas structured wool blazers, garment-washed Belgian/Portuguese linen, and 3-gauge cashmere rib knitting.',
    craftHighlightEs:
      'Blazers de lana semi-entretelados, lino europeo lavado en prenda y punto cashmere galga 3.',
    craftHighlightZh:
      '欧洲独立设计师首选低起订供应链：半麻衬收腰羊毛西装、成衣水洗亚麻与 3 针重磅羊绒横机织造。',
    sampleFeeUsd: '$140 – $240 / proto',
    contactChannel: 'porto-atelier@fashiontalk.app (Open Spec Ready)',
  },
  {
    id: 'sr-biella-drape-studio',
    name: 'Studio Modelli Milano & Biella',
    cityEn: 'Milan / Biella · Italy',
    cityEs: 'Milán / Biella · Italia',
    cityZh: '米兰 / 比耶拉 · 立体立裁版房',
    region: 'europe',
    minMoq: 5,
    batchRange: '5–25 pcs',
    leadDaysEn: '10–15 days',
    leadDaysZh: '10–15 天出样',
    gsmRange: [80, 460],
    specialties: ['wool', 'silk', 'organza', 'leather'],
    categories: ['blazer', 'dress', 'coat', 'trench'],
    cadFormats: ['Lectra .DXF', 'Browzwear VStitcher', 'CLO3D'],
    craftHighlightEn:
      'Bias-cut couture stand draping, Super 140s double-faced wool hand-splitting & concealed magnetic closures.',
    craftHighlightEs:
      'Moulage al bies sobre maniquí y acabado artesanal en lana doble faz Super 140s.',
    craftHighlightZh:
      '人台斜裁立裁出身，专精高支双面呢纯手工剖缝与无明扣暗门襟静奢廓形。',
    sampleFeeUsd: '$190 – $320 / proto',
    contactChannel: 'milano-modelli@fashiontalk.app (Open Spec Ready)',
  },
  {
    id: 'sr-nyc-garment-district',
    name: '38th St Indie Pattern & Grading Collective',
    cityEn: 'New York Garment District · USA',
    cityEs: 'Nueva York · EE. UU.',
    cityZh: '纽约第 38 街 · 独立品牌打版推码联盟',
    region: 'americas',
    minMoq: 1,
    batchRange: '1–30 pcs',
    leadDaysEn: '6–10 days',
    leadDaysZh: '6–10 天出样',
    gsmRange: [110, 520],
    specialties: ['wool', 'denim', 'linen', 'techwear', 'knit'],
    categories: ['blazer', 'jacket', 'dress', 'coat', 'shirt'],
    cadFormats: ['Tukatech .DXF', 'Gerber', 'CLO3D (.zprj)'],
    craftHighlightEn:
      'Zero-minimum 1st sample, live XS–XL digital grading, petite/tall hem block calibration & fit-model check.',
    craftHighlightEs:
      'Sin mínimo para primera muestra, escalado digital XS–XL y calibración petite/tall.',
    craftHighlightZh:
      '支持 1 件起打版与 XS–XL 全尺码数字化推码，提供 158cm Petite / 178cm Tall 双身形试衣实测。',
    sampleFeeUsd: '$150 – $280 / proto',
    contactChannel: 'nyc38-pattern@fashiontalk.app (Open Spec Ready)',
  },
];

export interface ScoredSampleRoom {
  room: VerifiedSampleRoom;
  compatibilityScore: number;
  matchReason: string;
}

export function matchSampleRoomsForGarment(
  design: FashionDesign | null,
  options: {
    targetMoq?: number;
    region?: SampleRoomRegion | 'all';
    locale?: Locale;
  } = {},
): ScoredSampleRoom[] {
  const targetMoq = options.targetMoq ?? 10;
  const region = options.region ?? 'all';
  const locale = options.locale ?? 'en';

  const texture = design?.dna.primaryTexture ?? 'wool';
  const category = design?.dna.category ?? 'coat';
  const gsm = design?.dna.fabrics[0]?.weightGsm ?? 240;

  return VERIFIED_SAMPLE_ROOMS.filter((r) => region === 'all' || r.region === region)
    .map((room) => {
      let score = 70;
      const reasons: string[] = [];

      if (room.specialties.includes(texture)) {
        score += 15;
        reasons.push(
          pick(locale, {
            en: `${texture} specialist`,
            es: `especialista en ${texture}`,
            zh: `专精 ${texture} 工艺`,
          }),
        );
      }
      if (room.categories.includes(category)) {
        score += 9;
        reasons.push(
          pick(locale, {
            en: `${category} block library`,
            es: `patronaje ${category}`,
            zh: `成熟 ${category} 基型库`,
          }),
        );
      }
      if (gsm >= room.gsmRange[0] && gsm <= room.gsmRange[1]) {
        score += 8;
        reasons.push(`${gsm}gsm ready`);
      }
      if (targetMoq >= room.minMoq) {
        score += 6;
        reasons.push(`MOQ ≥ ${room.minMoq}`);
      } else {
        score -= 12;
      }

      return {
        room,
        compatibilityScore: Math.min(99, Math.max(52, score)),
        matchReason: reasons.slice(0, 3).join(' · '),
      };
    })
    .sort((a, b) => b.compatibilityScore - a.compatibilityScore);
}

export function buildSampleRoomRfqBrief(
  design: FashionDesign,
  cutSheet: ProductionCutSheet | null,
  room: VerifiedSampleRoom,
  targetMoq: number,
  locale: Locale,
): string {
  const title = getLocalizedTitle(design, locale);
  const fab = design.dna.fabrics[0];
  const gsm = fab?.weightGsm ?? 220;
  const lookUrl = `${CREATOR_CONFIG.canonicalOrigin}/look/${design.slug || design.id}`;

  const measurementSummary = cutSheet
    ? cutSheet.measurements
        .map(
          (m) =>
            `  - ${m.code} ${m.label}: XS ${m.valuesCm.XS} / S ${m.valuesCm.S} / M ${m.valuesCm.M} / L ${m.valuesCm.L} / XL ${m.valuesCm.XL} cm`,
        )
        .join('\n')
    : `  - Category: ${design.dna.category} (${design.dna.silhouette} silhouette, ${design.dna.length} length)`;

  const yardageLine = cutSheet
    ? `Shell Yardage (${cutSheet.boltWidthCm}cm bolt, Size M): ${cutSheet.estimatedShellMeters}m | Lining: ${cutSheet.liningMeters}m | Seam Finish: ${cutSheet.seamFinish}`
    : `Primary Fabric: ${fab?.nameEn ?? design.dna.primaryTexture} (${gsm} gsm)`;

  return [
    `=== SAMPLE-ROOM & PATTERNMAKING RFQ ===`,
    `To: ${room.name} (${room.cityEn})`,
    `Piece: ${title} (${design.issueCode}) — Studio ${design.authorHandle}`,
    `Target Order: 1st Proto Sample (Size M) + Small Batch ${targetMoq} pcs`,
    `Preferred CAD Formats: ${room.cadFormats.join(', ')}`,
    ``,
    `1. FABRIC & CONSTRUCTION`,
    `- Primary Shell: ${fab?.nameEn ?? design.dna.primaryTexture} (${gsm} gsm)`,
    `- Collar / Sleeves: ${design.dna.collar} collar · ${design.dna.sleeves} sleeves`,
    `- ${yardageLine}`,
    ``,
    `2. GRADED MEASUREMENTS (XS–XL, CM)`,
    measurementSummary,
    ``,
    `3. INTERACTIVE TECH PACK & DNA JSON`,
    `- Visual Design Points & Fit Spec: ${lookUrl}`,
    `- Machine-Readable Garment DNA: ${lookUrl}/dna.json`,
  ].join('\n');
}
