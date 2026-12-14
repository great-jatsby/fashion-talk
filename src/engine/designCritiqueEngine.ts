import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { buildChineseImagePromptFromDNA } from './fashionNlu';
import { evaluateGarmentFit } from './fitPhysics';
import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';

export interface DesignCritiqueReport {
  strengthLine: string;
  watchOutLine: string;
  chromaticNote: string;
  nextIterations: Array<{
    id: string;
    label: string;
    reason: string;
    prompt: string;
  }>;
  aiRenderPrompts: {
    midjourneyFlux: string;
    chatgptNanoBanana: string;
    jimengDoubaoZh: string;
  };
}

/**
 * V1.2 Zero-Cost Design Director Critique & Multi-Agent Prompt Engine:
 * Analyzes fabric GSM vs silhouette drape, wearer proportion fit, and pigment contrast
 * to produce constructive design feedback, 3 actionable next iterations, and
 * ready-to-run prompts for external image/design agents ($0 platform token burn).
 */
export function buildDesignCritiqueReport(
  design: FashionDesign,
  fitProfile: UserFitProfile,
  locale: Locale,
): DesignCritiqueReport {
  const dna = design.dna;
  const fit = evaluateGarmentFit(design, fitProfile, locale);
  const gsm = dna.fabrics[0]?.weightGsm ?? 220;
  const fabNameEn = dna.fabrics[0]?.nameEn || dna.primaryTexture;
  const fabNameZh = dna.fabrics[0]?.name || dna.primaryTexture;
  const primaryColor = dna.palette[0];
  const title = getLocalizedTitle(design, locale);

  // 1. Structural & Fabric-to-Silhouette Harmony
  let strengthLine = pick(locale, {
    en: `${fabNameEn} (${gsm}gsm) holds the ${dna.silhouette} ${dna.category} line cleanly with balanced ${dna.collar} framing.`,
    es: `${fabNameEn} (${gsm}gsm) sostiene con limpieza la silueta ${dna.silhouette} y el cuello ${dna.collar}.`,
    zh: `${fabNameZh}（${gsm}g/㎡）与 ${dna.silhouette} 廓形匹配度很高，领口结构清晰耐看。`,
  });

  if (gsm >= 340 && dna.silhouette === 'architectural') {
    strengthLine = pick(locale, {
      en: `Heavyweight ${gsm}gsm ${fabNameEn} gives crisp sculptural shoulder and placket retention without collapsing.`,
      es: `El gramaje alto (${gsm}gsm) mantiene hombros y caída arquitectónica con precisión.`,
      zh: `${gsm}g 重磅 ${fabNameZh} 能稳稳撑起建筑感肩线与门襟折面，实穿立体感极强。`,
    });
  } else if (gsm <= 170 && dna.silhouette === 'draped') {
    strengthLine = pick(locale, {
      en: `Lightweight ${gsm}gsm ${fabNameEn} creates fluid movement and breathable layering in motion.`,
      es: `El tejido ligero (${gsm}gsm) aporta movimiento fluido y caída natural al caminar.`,
      zh: `${gsm}g 轻盈 ${fabNameZh} 在走动时会产生自然的空气流动感，叠穿毫不压身。`,
    });
  }

  // 2. Constructive Watch-Out (Proportion / GSM / Return-Risk)
  let watchOutLine = fit.verdictSummary;
  if (gsm >= 380 && dna.silhouette === 'draped') {
    watchOutLine = pick(locale, {
      en: `At ${gsm}gsm, ${fabNameEn} may feel stiff for a fluid draped cut — dropping to ~165–220gsm silk/linen will soften the fall.`,
      es: `Con ${gsm}gsm puede resultar rígido para un corte fluido; bajar a 165–220gsm suavizará la caída.`,
      zh: `当前克重 ${gsm}g 偏挺括，做垂坠廓形可能略显厚硬；若改用 165–220g 亚麻或重绉会更柔顺。`,
    });
  } else if (fit.returnRisk !== 'low') {
    watchOutLine = pick(locale, {
      en: `On ${fitProfile.heightCm}cm, the ${dna.length} hem carries ${fit.returnRisk} proportion risk (${fit.hemZoneBuyerLabel}) — shortening 5–7cm improves leg ratio.`,
      es: `En ${fitProfile.heightCm}cm el largo ${dna.length} queda en ${fit.hemZoneBuyerLabel}; acortar 5–7cm equilibra la proporción.`,
      zh: `在 ${fitProfile.heightCm}cm 身形上当前下摆落在${fit.hemZoneBuyerLabel}，微调缩短 5–7cm 会显著降低压个子风险。`,
    });
  }

  // 3. Chromatic Note
  const hex = primaryColor?.hex || '#1F3A3D';
  const r = parseInt(hex.slice(1, 3), 16) || 31;
  const g = parseInt(hex.slice(3, 5), 16) || 58;
  const b = parseInt(hex.slice(5, 7), 16) || 61;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const chromaticNote =
    lum > 0.7
      ? pick(locale, {
          en: `Light tonal value (${hex}): relies on seam topstitching, pleats, or matte-vs-sheer texture contrast so details read from 3 meters away.`,
          es: `Tono claro (${hex}): destaca mejor añadiendo pliegues, pespuntes o contraste mate/translúcido.`,
          zh: `浅明度主色（${hex}）：建议依靠明线省道、压褶或哑光/微透材质反差来拉开近景层次。`,
        })
      : lum < 0.22
        ? pick(locale, {
            en: `Deep noir value (${hex}): absorbs light — hardware accents, raw edges, or satin/organza panels keep the silhouette legible.`,
            es: `Tono profundo (${hex}): herrajes sutiles o paneles translúcidos evitan que la silueta se aplane.`,
            zh: `深暗调主色（${hex}）：容易吃光，加入金属五金、毛边或异材质拼接能避免全身糊成一团。`,
          })
        : pick(locale, {
            en: `Mid-tone pigment (${hex}): versatile across warm indoor and overcast daylight without washing out skin tones.`,
            es: `Tono medio equilibrado (${hex}): versátil bajo luz natural e interior sin apagar la piel.`,
            zh: `中明度主色（${hex}）：室内暖光与自然阴天光下都不挑肤色，商业实穿度很高。`,
          });

  // 4. Three Actionable Iteration Directions
  const nextIterations = [
    {
      id: 'proportion',
      label:
        dna.length === 'maxi' || dna.length === 'midi'
          ? pick(locale, { en: 'Petite-Friendly Midi/Cropped Ratio', es: 'Proporción Más Corta', zh: '优化小个子实穿衣长比例' })
          : pick(locale, { en: 'Elongate into Runway Midi', es: 'Alargar a Corte Midi', zh: '延伸为修长中长款气场' }),
      reason:
        dna.length === 'maxi' || dna.length === 'midi'
          ? pick(locale, { en: 'Lifts visual waist & cuts return risk', es: 'Eleva cintura y reduce devoluciones', zh: '抬高视觉腰线，降低网购退货率' })
          : pick(locale, { en: 'Adds vertical editorial presence', es: 'Aporta verticalidad editorial', zh: '强化纵向线条与走动气场' }),
      prompt:
        dna.length === 'maxi' || dna.length === 'midi'
          ? pick(locale, {
              en: 'Shorten length to clean high-waist cropped proportion with sculpted waist belt',
              es: 'Acortar a proporción corta de cintura alta con cinturón',
              zh: '把衣长改短为利落高腰比例，并配一条收腰系带',
            })
          : pick(locale, {
              en: 'Extend length to fluid midi silhouette with asymmetric side slit',
              es: 'Extender a largo midi fluido con abertura lateral',
              zh: '把衣长延伸到中长款过膝比例，加一处克制的不对称开衩',
            }),
    },
    {
      id: 'textile',
      label:
        dna.primaryTexture === 'linen'
          ? pick(locale, { en: 'Autumn Structured Merino Wool', es: 'Versión Lana Merino', zh: '跨季精纺羊毛呢版本' })
          : pick(locale, { en: 'Trans-Seasonal Washed Linen', es: 'Versión Lino Lavado', zh: '轻盈水洗比利时亚麻版' }),
      reason: pick(locale, {
        en: 'Expands garment into a second climate & price tier',
        es: 'Adapta la pieza a otra temporada comercial',
        zh: '用同一版型拓展春夏/秋冬第二产品线',
      }),
      prompt:
        dna.primaryTexture === 'linen'
          ? pick(locale, {
              en: 'Switch fabric to warm oat 310gsm double-faced merino wool',
              es: 'Cambiar tejido a lana merino doble faz color avena',
              zh: '面料换成 310g 暖燕麦色双面精纺美利奴羊毛',
            })
          : pick(locale, {
              en: 'Switch fabric to breathable 165gsm washed Belgian linen in bone ivory',
              es: 'Cambiar tejido a lino belga lavado 165gsm color marfil',
              zh: '面料换成 165g 透气水洗比利时亚麻，色调调为骨白色',
            }),
    },
    {
      id: 'craft',
      label:
        dna.collar === 'mandarin'
          ? pick(locale, { en: 'Asymmetric Concealed Wrap Lapel', es: 'Solapa Cruzada Oculta', zh: '建筑感不对称暗扣驳领' })
          : pick(locale, { en: 'Minimalist Song Stand Collar', es: 'Cuello Mao Minimalista', zh: '东方极简宋代微立领' }),
      reason: pick(locale, {
        en: 'Sharpens neckline signature in portrait & street shots',
        es: 'Define una firma reconocible en el cuello',
        zh: '强化上半身第一眼辨识度与领部记忆点',
      }),
      prompt:
        dna.collar === 'mandarin'
          ? pick(locale, {
              en: 'Change collar to asymmetric tailored wrap lapel with hidden closure',
              es: 'Cambiar a solapa asimétrica cruzada con cierre oculto',
              zh: '领型改成 12 度斜裁不对称大驳领与隐形暗钩闭合',
            })
          : pick(locale, {
              en: 'Change collar to crisp Song mandarin stand collar with subtle handmade knot',
              es: 'Cambiar a cuello Mao Song estructurado',
              zh: '领型改成 4cm 挺括宋代微弧立领配一组克制手工盘扣',
            }),
    },
  ];

  // 5. Multi-Model Ready-to-Run Visual Generation Prompts
  const colorNameEn = primaryColor?.nameEn || 'Studio Neutral';
  const detailsPhrase = dna.details.join(', ') || 'clean minimal seams';

  const midjourneyFlux = `${dna.imagePrompt || `Full-length editorial lookbook photography of ${design.titleEn}`}, ${colorNameEn} (${hex}) ${fabNameEn} (${gsm}gsm), ${dna.silhouette} silhouette, ${dna.collar} collar, ${dna.length} length, ${detailsPhrase}, neutral museum limestone studio background, natural diffused daylight, crisp fabric micro-texture, shot on medium format 80mm --ar 3:4 --style raw --v 6.1`;

  const chatgptNanoBanana = `Create a full-length 3:4 luxury fashion lookbook photograph of "${title}" (${design.titleEn}). Garment specification: ${dna.silhouette} ${dna.category} in ${colorNameEn} (${hex}), crafted from ${fabNameEn} (${gsm}gsm), featuring ${dna.collar} neckline, ${dna.sleeves} sleeves, ${dna.length} hem, and ${detailsPhrase}. Minimal neutral limestone gallery backdrop (#F2F1ED), soft museum lighting, realistic fabric drape, head-to-toe framing.`;

  const jimengDoubaoZh = buildChineseImagePromptFromDNA(dna, design.title);

  return {
    strengthLine,
    watchOutLine,
    chromaticNote,
    nextIterations,
    aiRenderPrompts: {
      midjourneyFlux,
      chatgptNanoBanana,
      jimengDoubaoZh,
    },
  };
}
