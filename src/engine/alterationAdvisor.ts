import { pick } from '../data/i18n';
import { Locale } from '../types/fashion';
import type { StoreFitCategory } from './urlSpecCodecs';

export type AlterationFeasibilityKind =
  | 'none'
  | 'easy'
  | 'moderate'
  | 'structural_warning';

export interface AlterationAdvisory {
  category: StoreFitCategory;
  originalLengthCm: number;
  targetLengthCm: number;
  hemTrimCm: number;
  safeEasyMaxCm: number;
  moderateMaxCm: number;
  feasibility: AlterationFeasibilityKind;
  estimatedTailorUsdRange: [number, number];
  badgeLabel: string;
  proportionRiskNote: string;
  tailorShopInstruction: string;
}

const CATEGORY_ALTERATION_THRESHOLDS: Record<
  StoreFitCategory,
  { easyMaxCm: number; moderateMaxCm: number; baseEasyUsd: [number, number]; baseModUsd: [number, number]; baseWarnUsd: [number, number] }
> = {
  blazer: {
    easyMaxCm: 3,
    moderateMaxCm: 5,
    baseEasyUsd: [22, 38],
    baseModUsd: [35, 58],
    baseWarnUsd: [55, 95],
  },
  top: {
    easyMaxCm: 4,
    moderateMaxCm: 7,
    baseEasyUsd: [14, 24],
    baseModUsd: [22, 36],
    baseWarnUsd: [32, 55],
  },
  coat: {
    easyMaxCm: 6,
    moderateMaxCm: 12,
    baseEasyUsd: [24, 40],
    baseModUsd: [36, 60],
    baseWarnUsd: [55, 90],
  },
  trench: {
    easyMaxCm: 6,
    moderateMaxCm: 12,
    baseEasyUsd: [22, 38],
    baseModUsd: [35, 58],
    baseWarnUsd: [52, 88],
  },
  dress: {
    easyMaxCm: 8,
    moderateMaxCm: 15,
    baseEasyUsd: [18, 32],
    baseModUsd: [28, 48],
    baseWarnUsd: [45, 78],
  },
};

/**
 * Deterministic Tailor Alteration Feasibility, Pocket/Vent Balance & Cost Advisor ($0 AI tokens).
 *
 * Solves a critical real-world shopping blind spot: "Just hem it -16cm" ruins garment proportions on
 * structured blazers (`>= 6cm` shifts lower pockets onto the bottom edge) and vented coats (`>= 13cm`
 * truncates the back vent). Categorizes any proposed hem trim into `none | easy | moderate | structural_warning`
 * with monotonic cost bands and a ready-to-show instruction note for any neighborhood tailor.
 */
export function evaluateAlterationFeasibility(
  categoryRaw: StoreFitCategory,
  rawOriginalLengthCm: number,
  rawTargetLengthCm: number,
  locale: Locale = 'en',
): AlterationAdvisory {
  const category: StoreFitCategory =
    categoryRaw === 'trench' ||
    categoryRaw === 'dress' ||
    categoryRaw === 'blazer' ||
    categoryRaw === 'top'
      ? categoryRaw
      : 'coat';
  const originalLengthCm = Math.min(
    155,
    Math.max(36, Number.isFinite(rawOriginalLengthCm) ? Math.round(rawOriginalLengthCm) : 118),
  );
  const targetLengthCm = Math.min(
    155,
    Math.max(36, Number.isFinite(rawTargetLengthCm) ? Math.round(rawTargetLengthCm) : originalLengthCm),
  );
  const hemTrimCm = Math.max(0, originalLengthCm - targetLengthCm);
  const cfg = CATEGORY_ALTERATION_THRESHOLDS[category];

  if (hemTrimCm === 0) {
    return {
      category,
      originalLengthCm,
      targetLengthCm,
      hemTrimCm: 0,
      safeEasyMaxCm: cfg.easyMaxCm,
      moderateMaxCm: cfg.moderateMaxCm,
      feasibility: 'none',
      estimatedTailorUsdRange: [0, 0],
      badgeLabel: pick(locale, {
        en: 'No Hemming Needed · $0 Tailor Cost',
        es: 'Sin Arreglo Necesario · $0 Sastre',
        zh: '无需改短衣长 · 0 改衣费直接穿',
      }),
      proportionRiskNote: pick(locale, {
        en: 'Original store length already sits cleanly in your height sweet-spot.',
        es: 'El largo original ya cae limpio en tu estatura.',
        zh: '原版衣长已落在你的黄金比例区间，口袋与下摆比例完整。',
      }),
      tailorShopInstruction: pick(locale, {
        en: `No hem alteration required (${originalLengthCm}cm ${category}).`,
        es: `Sin modificación de bajo (${category} ${originalLengthCm}cm).`,
        zh: `原衣长 ${originalLengthCm}cm 无需改短。`,
      }),
    };
  }

  const finalLen = originalLengthCm - hemTrimCm;

  if (hemTrimCm <= cfg.easyMaxCm) {
    return {
      category,
      originalLengthCm,
      targetLengthCm: finalLen,
      hemTrimCm,
      safeEasyMaxCm: cfg.easyMaxCm,
      moderateMaxCm: cfg.moderateMaxCm,
      feasibility: 'easy',
      estimatedTailorUsdRange: cfg.baseEasyUsd,
      badgeLabel: pick(locale, {
        en: `✓ Easy Standard Hem (-${hemTrimCm}cm · Est. $${cfg.baseEasyUsd[0]}–$${cfg.baseEasyUsd[1]})`,
        es: `✓ Bajo Sencillo (-${hemTrimCm}cm · Est. $${cfg.baseEasyUsd[0]}–$${cfg.baseEasyUsd[1]})`,
        zh: `✓ 常规简单改短（-${hemTrimCm}cm · 裁缝铺约 $${cfg.baseEasyUsd[0]}–$${cfg.baseEasyUsd[1]}）`,
      }),
      proportionRiskNote: pick(locale, {
        en: `Safe trim within ${cfg.easyMaxCm}cm — pocket height, buttons, and silhouette balance stay intact.`,
        es: `Ajuste seguro (<= ${cfg.easyMaxCm}cm) — bolsillos, botones y caída se mantienen intactos.`,
        zh: `改短幅度在 ${cfg.easyMaxCm}cm 安全线内，不会破坏口袋位置、纽扣间距与原有版型。`,
      }),
      tailorShopInstruction: pick(locale, {
        en: `Tailor Note: Shorten ${category} bottom hem by ${hemTrimCm}cm (from ${originalLengthCm}cm to ${finalLen}cm finished back length), matching original blind/topstitch finish.`,
        es: `Nota Sastre: Acortar bajo de ${category} ${hemTrimCm}cm (de ${originalLengthCm}cm a ${finalLen}cm largo espalda final), manteniendo costura original.`,
        zh: `给裁缝师傅的说明：请将这件${category === 'coat' ? '大衣' : category === 'trench' ? '风衣' : category === 'dress' ? '连衣裙' : category === 'blazer' ? '西装' : '上衣'}下摆整体改短 ${hemTrimCm}cm（后中成衣长由 ${originalLengthCm}cm 改为 ${finalLen}cm），保留原版封边工艺。`,
      }),
    };
  }

  if (hemTrimCm <= cfg.moderateMaxCm) {
    return {
      category,
      originalLengthCm,
      targetLengthCm: finalLen,
      hemTrimCm,
      safeEasyMaxCm: cfg.easyMaxCm,
      moderateMaxCm: cfg.moderateMaxCm,
      feasibility: 'moderate',
      estimatedTailorUsdRange: cfg.baseModUsd,
      badgeLabel: pick(locale, {
        en: `△ Moderate Alteration (-${hemTrimCm}cm · Est. $${cfg.baseModUsd[0]}–$${cfg.baseModUsd[1]})`,
        es: `△ Arreglo Moderado (-${hemTrimCm}cm · Est. $${cfg.baseModUsd[0]}–$${cfg.baseModUsd[1]})`,
        zh: `△ 中度改衣（-${hemTrimCm}cm · 需注意开衩/口袋比例 · 约 $${cfg.baseModUsd[0]}–$${cfg.baseModUsd[1]}）`,
      }),
      proportionRiskNote:
        category === 'blazer'
          ? pick(locale, {
              en: 'Check lower welt pocket clearance: ask your tailor to ensure at least 5cm remains below pocket flaps.',
              es: 'Verifica que queden al menos 5cm debajo de los bolsillos inferiores del blazer.',
              zh: '西装改短超过 3cm 请先确认下口袋距离底边至少保留 5cm，避免口袋贴底显局促。',
            })
          : pick(locale, {
              en: 'Doable at a skilled tailor — ask them to re-balance the back vent or lining hem cleanly.',
              es: 'Viable con buen sastre — pide reequilibrar la abertura trasera y el forro.',
              zh: '经验裁缝可改——若衣服有后中开衩或挂面里布，请提醒师傅同步重做开衩封角。',
            }),
      tailorShopInstruction: pick(locale, {
        en: `Tailor Note: Shorten ${category} hem by ${hemTrimCm}cm (${originalLengthCm}cm → ${finalLen}cm finished back length). Re-finish lining & back vent corner cleanly; verify lower pocket clearance before cutting.`,
        es: `Nota Sastre: Acortar ${category} ${hemTrimCm}cm (${originalLengthCm}cm → ${finalLen}cm). Ajustar forro y abertura trasera; verificar distancia a bolsillos antes de cortar.`,
        zh: `给裁缝师傅的说明：后中衣长拟改短 ${hemTrimCm}cm（${originalLengthCm}cm → ${finalLen}cm）。剪裁前请先比对下口袋距底边余量，并同步收短里布与后开衩封角。`,
      }),
    };
  }

  return {
    category,
    originalLengthCm,
    targetLengthCm: finalLen,
    hemTrimCm,
    safeEasyMaxCm: cfg.easyMaxCm,
    moderateMaxCm: cfg.moderateMaxCm,
    feasibility: 'structural_warning',
    estimatedTailorUsdRange: cfg.baseWarnUsd,
    badgeLabel: pick(locale, {
      en: `⚠ Heavy Trim Warning (-${hemTrimCm}cm · Est. $${cfg.baseWarnUsd[0]}–$${cfg.baseWarnUsd[1]}+ · Pockets/Vent Shift)`,
      es: `⚠ Aviso Proporción (-${hemTrimCm}cm · Est. $${cfg.baseWarnUsd[0]}–$${cfg.baseWarnUsd[1]}+ · Altera Bolsillos)`,
      zh: `⚠ 大幅改短预警（-${hemTrimCm}cm · 易破坏口袋/开衩比例 · 建议换短版或定制）`,
    }),
    proportionRiskNote: pick(locale, {
      en: `Cutting ${hemTrimCm}cm off a ${originalLengthCm}cm ${category} often places pockets or vents too low — pick a Petite block (${finalLen}cm native cut) or wear heels instead.`,
      es: `Recortar ${hemTrimCm}cm suele descompensar bolsillos y abertura — mejor busca patrón Petite (${finalLen}cm nativo).`,
      zh: `直接剪掉 ${hemTrimCm}cm 会导致下口袋贴近底边或后开衩被截断，改衣费高且版型易失衡——更推荐直接选小个子短版（原生 ${finalLen}cm 版型）。`,
    }),
    tailorShopInstruction: pick(locale, {
      en: `Tailor / Studio Note: Standard -${hemTrimCm}cm hem trim risks pocket/vent distortion (${originalLengthCm}cm → ${finalLen}cm). Recommend ordering a native Petite Hem Block (${finalLen}cm) or limiting hem trim to -${cfg.moderateMaxCm}cm.`,
      es: `Nota Estudio/Sastre: Recortar -${hemTrimCm}cm altera bolsillos (${originalLengthCm}cm → ${finalLen}cm). Mejor pedir bloque Petite nativo (${finalLen}cm) o limitar recorte a -${cfg.moderateMaxCm}cm.`,
      zh: `裁缝/定制建议：成衣直接改短 ${hemTrimCm}cm（${originalLengthCm}cm → ${finalLen}cm）易破坏口袋与下摆比例；建议向工作室申请原生短版纸样（目标衣长 ${finalLen}cm），或最多保守改短 ${cfg.moderateMaxCm}cm 搭配跟鞋。`,
    }),
  };
}
