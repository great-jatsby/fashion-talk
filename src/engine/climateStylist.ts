import { pick } from '../data/i18n';
import { FashionDesign, Locale } from '../types/fashion';

export type ClimateCondition = 'clear' | 'rain' | 'wind' | 'humid';

export interface ClimateCityPreset {
  id: string;
  tempC: number;
  condition: ClimateCondition;
  cityEn: string;
  cityEs: string;
  cityZh: string;
  vibeEn: string;
  vibeEs: string;
  vibeZh: string;
}

export const CLIMATE_CITY_PRESETS: ClimateCityPreset[] = [
  {
    id: 'milan-winter',
    tempC: 6,
    condition: 'wind',
    cityEn: '6°C · Crisp Milan',
    cityEs: '6°C · Milán Invernal',
    cityZh: '6°C · 冬日米兰微风',
    vibeEn: 'Heavy wool, lambskin & architectural down layering (310–520 gsm)',
    vibeEs: 'Lana estructurada, piel y plumón arquitectónico (310–520 gsm)',
    vibeZh: '高支精纺羊毛、植鞣皮大衣与建筑折纸羽绒叠穿（310–520g）',
  },
  {
    id: 'tokyo-rain',
    tempC: 14,
    condition: 'rain',
    cityEn: '14°C · Rainy Tokyo',
    cityEs: '14°C · Tokio Lluvioso',
    cityZh: '14°C · 东京雨夜漫步',
    vibeEn: '3L ripstop shell, matte mulberry silk trench & ribbed knit core (180–365 gsm)',
    vibeEs: 'Chaqueta técnica 3L, gabardina de seda mate y punto acanalado (180–365 gsm)',
    vibeZh: '3L 防风微格机能夹克、重磅真丝宋领风衣与粗针羊绒内搭（180–365g）',
  },
  {
    id: 'paris-gallery',
    tempC: 19,
    condition: 'clear',
    cityEn: '19°C · Breezy Paris',
    cityEs: '19°C · París de Galerías',
    cityZh: '19°C · 巴黎画廊晴日',
    vibeEn: 'Sculpted wool blazer, upcycled denim & breathable linen-silk base (155–340 gsm)',
    vibeEs: 'Blazer arquitectónico, denim reciclado y camisa de lino-seda (155–340 gsm)',
    vibeZh: '雕塑收腰西装、手工单宁外套与透气亚麻衬衫（155–340g）',
  },
  {
    id: 'kyoto-summer',
    tempC: 27,
    condition: 'humid',
    cityEn: '27°C · Coastal Kyoto',
    cityEs: '27°C · Kioto Cálido',
    cityZh: '27°C · 京都夏日晚风',
    vibeEn: 'Washed 155gsm Belgian linen, micro-pleated silk & 62gsm sheer organza',
    vibeEs: 'Lino belga lavado 155gsm, microplisados y organza translúcida 62gsm',
    vibeZh: '155g 水洗长纤亚麻、高温微压褶长裙与 62g 半透明欧根纱（60–190g）',
  },
];

export interface ClimateCapsuleRecommendation {
  tempC: number;
  condition: ClimateCondition;
  targetGsmRange: [number, number];
  comfortScore: number;
  suggestedTitle: string;
  rationale: string;
  looks: FashionDesign[];
}

export function computeIdealGsmWindow(
  tempC: number,
  condition: ClimateCondition = 'clear',
): [number, number] {
  const safeTemp = Number.isFinite(tempC) ? tempC : 18;
  if (safeTemp <= 8) return [280, 560];
  if (safeTemp <= 15) return condition === 'rain' ? [180, 420] : [210, 440];
  if (safeTemp <= 22) return [130, 320];
  return [55, 195];
}

export function recommendClimateCapsule(
  allLooks: FashionDesign[],
  tempC: number,
  condition: ClimateCondition = 'clear',
  locale: Locale = 'en',
  maxPieces = 4,
): ClimateCapsuleRecommendation {
  const safeTemp = Number.isFinite(tempC) ? tempC : 18;
  const limit = Math.max(0, Math.floor(Number.isFinite(maxPieces) ? maxPieces : 4));
  const [minGsm, maxGsm] = computeIdealGsmWindow(safeTemp, condition);
  const midGsm = (minGsm + maxGsm) / 2;

  const scored = allLooks.map((look) => {
    const gsm = look.dna.fabrics[0]?.weightGsm ?? 220;
    const tex = look.dna.primaryTexture;
    const cat = look.dna.category;
    let score = 82;

    // GSM thermal distance scoring
    if (gsm >= minGsm && gsm <= maxGsm) {
      score += 14 - Math.min(10, Math.abs(gsm - midGsm) / 25);
    } else {
      const overshoot = gsm < minGsm ? minGsm - gsm : gsm - maxGsm;
      score -= Math.min(36, overshoot / 8);
    }

    // Condition-specific fiber physics bonus
    if (condition === 'rain') {
      if (tex === 'techwear' || cat === 'trench') score += 12;
      if (tex === 'linen' && safeTemp < 20) score -= 8;
    } else if (condition === 'wind') {
      if (tex === 'leather' || tex === 'wool' || tex === 'techwear') score += 10;
      if (tex === 'organza' && safeTemp < 16) score -= 12;
    } else if (condition === 'humid') {
      if (tex === 'linen' || tex === 'organza' || tex === 'silk') score += 13;
      if (tex === 'leather' || gsm > 360) score -= 18;
    }

    return { look, score: Math.max(35, Math.min(99, Math.round(score))) };
  });

  scored.sort((a, b) => b.score - a.score);

  // Pick diverse categories first so the capsule forms a wearable layered rotation (strictly unique by look.id)
  const chosen: FashionDesign[] = [];
  const usedCats = new Set<string>();
  const usedIds = new Set<string>();
  const topScores: number[] = [];

  for (const item of scored) {
    if (chosen.length >= limit) break;
    if (!usedIds.has(item.look.id) && !usedCats.has(item.look.dna.category)) {
      chosen.push(item.look);
      usedCats.add(item.look.dna.category);
      usedIds.add(item.look.id);
      topScores.push(item.score);
    }
  }
  for (const item of scored) {
    if (chosen.length >= limit) break;
    if (!usedIds.has(item.look.id)) {
      chosen.push(item.look);
      usedIds.add(item.look.id);
      topScores.push(item.score);
    }
  }

  const comfortScore =
    topScores.length > 0
      ? Math.round(topScores.reduce((a, b) => a + b, 0) / topScores.length)
      : 88;

  const tempTag = `${Math.round(safeTemp)}°C`;
  const condWord = pick(locale, {
    en:
      condition === 'rain'
        ? 'Rain-Ready'
        : condition === 'wind'
          ? 'Wind-Shield'
          : condition === 'humid'
            ? 'Breathable'
            : 'Day-to-Night',
    es:
      condition === 'rain'
        ? 'Bajo Lluvia'
        : condition === 'wind'
          ? 'Cortaviento'
          : condition === 'humid'
            ? 'Transpirable'
            : 'Versátil',
    zh:
      condition === 'rain'
        ? '防雨通勤'
        : condition === 'wind'
          ? '抗风保暖'
          : condition === 'humid'
            ? '高湿透气'
            : '昼夜叠穿',
  });

  const suggestedTitle = pick(locale, {
    en: `${tempTag} ${condWord} GSM Capsule (${minGsm}–${maxGsm}g)`,
    es: `Cápsula ${condWord} ${tempTag} (${minGsm}–${maxGsm}g)`,
    zh: `${tempTag} ${condWord}克重胶囊系列（${minGsm}–${maxGsm}g）`,
  });

  const rationale = pick(locale, {
    en: `Calibrated for ${tempTag} (${condWord.toLowerCase()}): prioritizes ${minGsm}–${maxGsm} gsm fabrics across ${chosen.length} complementary silhouettes so outer shells and base layers breathe without overheating.`,
    es: `Calibrado para ${tempTag}: prioriza tejidos de ${minGsm}–${maxGsm} gsm en ${chosen.length} siluetas complementarias.`,
    zh: `针对 ${tempTag} ${condWord}气候定标：自动筛选 ${minGsm}–${maxGsm} gsm 黄金克重区间并错开内外层品类，兼顾体感呼吸度与整季色系和谐。`,
  });

  return {
    tempC: safeTemp,
    condition,
    targetGsmRange: [minGsm, maxGsm],
    comfortScore,
    suggestedTitle,
    rationale,
    looks: chosen,
  };
}
