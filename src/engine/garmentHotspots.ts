import { pick } from '../data/i18n';
import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { cmToFeetInches, FitEvaluationResult } from './fitPhysics';

export type AnatomyZoneId = 'collar' | 'fabric' | 'silhouette' | 'hem';

export interface AnatomyQuickAction {
  label: string;
  prompt: string;
}

export interface GarmentAnatomyPin {
  id: AnatomyZoneId;
  indexLabel: string;
  title: string;
  xPct: number; // % from left on the 3:4 portrait print
  yPct: number; // % from top on the 3:4 portrait print
  specSummary: string;
  detailNote: string;
  actions: AnatomyQuickAction[];
}

/**
 * Generates 4 garment-aware interactive Couture Anatomy Pins directly overlaid on the 3:4 runway print
 * so every visitor immediately sees how to inspect AND directly tailor collar, fabric, silhouette, or hem.
 */
export function getGarmentAnatomyPins(
  design: FashionDesign,
  fitProfile: UserFitProfile,
  fit: FitEvaluationResult,
  locale: Locale,
): GarmentAnatomyPin[] {
  const dna = design.dna;
  const primaryFabric = dna.fabrics[0];
  const heightLabel =
    fitProfile.unit === 'ft' ? cmToFeetInches(fitProfile.heightCm) : `${fitProfile.heightCm}cm`;

  const collarCoords: Record<string, { x: number; y: number }> = {
    dress: { x: 50, y: 26 },
    hoodie: { x: 50, y: 25 },
    jacket: { x: 50, y: 27 },
    default: { x: 50, y: 25 },
  };
  const collarPos = collarCoords[dna.category] || collarCoords.default;

  const isCropped = dna.length === 'cropped';
  const silhouetteY = isCropped ? 45 : 54;
  const hemY =
    dna.length === 'cropped' ? 56 : dna.length === 'hip' ? 66 : dna.length === 'midi' ? 76 : 83;

  const collarLabels: Record<typeof dna.collar, { en: string; es: string; zh: string }> = {
    mandarin: { en: 'Song Mandarin Stand Collar', es: 'Cuello Mao Song', zh: '宋代立领结构' },
    lapel: { en: 'Architectural Peak Lapel', es: 'Solapa Arquitectónica', zh: '建筑雕塑驳领' },
    asymmetric: { en: 'Asymmetric Draped Neckline', es: 'Escote Asimétrico', zh: '不对称雕塑领口' },
    hooded: { en: 'Protective Sculpted Hood', es: 'Capucha Escultórica', zh: '高护颈雕塑连帽' },
    funnel: { en: 'Sculptural Draped Funnel Neck', es: 'Cuello Embudo Escultórico', zh: '雕塑高漏斗翻领' },
    'v-neck': { en: 'Tailored Plunging V-Neck', es: 'Escote en V Sastre', zh: '利落雕塑 V 领' },
    crew: { en: 'Minimalist Clean Crew', es: 'Cuello Redondo Limpio', zh: '极简干净圆领' },
  };

  return [
    {
      id: 'collar',
      indexLabel: '01',
      title: pick(locale, {
        en: 'Collar & Shoulder',
        es: 'Cuello y Hombros',
        zh: '领型与肩线',
      }),
      xPct: collarPos.x,
      yPct: collarPos.y,
      specSummary: pick(locale, collarLabels[dna.collar] ?? collarLabels.lapel),
      detailNote: fit.shoulderVerdict,
      actions: [
        {
          label: pick(locale, { en: 'Song Mandarin', es: 'Cuello Mao', zh: '宋代立领' }),
          prompt: pick(locale, {
            en: 'Change collar to Song mandarin stand collar with subtle brass frog detail',
            es: 'Cambiar a cuello Mao Song con botón anudado',
            zh: '改成宋代极简立领配隐形盘扣',
          }),
        },
        {
          label: pick(locale, { en: 'Peak Lapel', es: 'Solapa Pico', zh: '建筑驳领' }),
          prompt: pick(locale, {
            en: 'Change collar to sharp architectural peak lapel',
            es: 'Cambiar a solapa arquitectónica',
            zh: '改成利落建筑感雕塑大驳领',
          }),
        },
        {
          label: pick(locale, { en: 'Asymmetric Neck', es: 'Escote Asimétrico', zh: '不对称领' }),
          prompt: pick(locale, {
            en: 'Change neckline to sculptural asymmetric draped collar',
            es: 'Cambiar a escote drapeado asimétrico',
            zh: '改成不对称垂坠雕塑领口',
          }),
        },
      ],
    },
    {
      id: 'fabric',
      indexLabel: '02',
      title: pick(locale, {
        en: 'Textile & Weave',
        es: 'Tejido y Caída',
        zh: '面料与垂坠',
      }),
      xPct: 37,
      yPct: 41,
      specSummary: `${locale === 'zh' ? primaryFabric?.name : primaryFabric?.nameEn} · ${fit.material.weightGsm} gsm`,
      detailNote: `${fit.material.drapeLabel} · ${fit.material.climateRange}`,
      actions: [
        {
          label: pick(locale, { en: 'Washed Linen', es: 'Lino Lavado', zh: '水洗亚麻' }),
          prompt: pick(locale, {
            en: 'Switch fabric to bone-white washed Belgian linen',
            es: 'Cambiar tejido a lino belga lavado color hueso',
            zh: '换成月白色水洗比利时亚麻面料',
          }),
        },
        {
          label: pick(locale, { en: 'Heavy Silk', es: 'Seda Pesada', zh: '重磅真丝' }),
          prompt: pick(locale, {
            en: 'Switch fabric to heavy matte mulberry silk',
            es: 'Cambiar tejido a seda morera mate pesada',
            zh: '换成重磅哑光桑蚕丝面料',
          }),
        },
        {
          label: pick(locale, { en: 'Oat Cashmere', es: 'Cachemir Avena', zh: '燕麦羊绒' }),
          prompt: pick(locale, {
            en: 'Switch fabric to warm oat double-faced wool cashmere',
            es: 'Cambiar tejido a lana cachemir color avena',
            zh: '换成暖调燕麦双面精纺羊绒呢',
          }),
        },
      ],
    },
    {
      id: 'silhouette',
      indexLabel: '03',
      title: pick(locale, {
        en: 'Cut & Craft',
        es: 'Corte y Detalle',
        zh: '廓形与工艺',
      }),
      xPct: 62,
      yPct: silhouetteY,
      specSummary: (() => {
        const silMap: Record<typeof dna.silhouette, { en: string; es: string; zh: string }> = {
          oversized: { en: 'Oversized Ease', es: 'Volumen Holgado', zh: '松弛大廓形' },
          tailored: { en: 'Tailored Cut', es: 'Corte Sastre', zh: '立体收腰剪裁' },
          architectural: { en: 'Architectural Volume', es: 'Volumen Arquitectónico', zh: '建筑雕塑廓形' },
          draped: { en: 'Fluid Drape', es: 'Caída Fluida', zh: '流动垂坠廓形' },
          cropped: { en: 'Cropped Proportion', es: 'Proporción Corta', zh: '利落短款比例' },
        };
        const detailMap: Record<string, { en: string; es: string; zh: string }> = {
          'frog-buttons': { en: 'Silk Frog Buttons', es: 'Botones Chinos', zh: '手工盘扣' },
          zipper: { en: 'Metal Zip', es: 'Cremallera', zh: '氧化金属拉链' },
          belt: { en: 'Draped Belt', es: 'Cinturón', zh: '垂坠腰带' },
          pleats: { en: 'Micro-Pleats', es: 'Plisado', zh: '立体压褶' },
          'cargo-pockets': { en: '3D Pockets', es: 'Bolsillos 3D', zh: '立体贴袋' },
          'asymmetric-hem': { en: 'Asymmetric Hem', es: 'Bajo Asimétrico', zh: '不对称下摆' },
          'layered-panel': { en: 'Layered Panels', es: 'Paneles en Capas', zh: '悬浮叠层' },
          embroidery: { en: 'Fine Embroidery', es: 'Bordado', zh: '细密刺绣' },
          cutout: { en: 'Tailored Cutout', es: 'Abertura Sutil', zh: '克制镂空' },
          'raw-edge': { en: 'Artisan Raw Seam', es: 'Costura Viva', zh: '手工毛边' },
        };
        const silLabel = pick(locale, silMap[dna.silhouette] ?? silMap.draped);
        const detText = dna.details
          .slice(0, 2)
          .map((d) => pick(locale, detailMap[d] ?? { en: d, es: d, zh: d }))
          .join(' · ');
        return detText ? `${silLabel} · ${detText}` : silLabel;
      })(),
      detailNote:
        locale === 'zh'
          ? dna.constructionNotes[0] || fit.verdictSummary
          : pick(locale, {
              en: `Clean ${dna.silhouette} silhouette designed for natural drape and easy movement.`,
              es: `Silueta ${dna.silhouette} pensada para caída natural y movimiento cómodo.`,
              zh: '',
            }),
      actions: [
        {
          label: pick(locale, { en: 'Cinched Belt', es: 'Añadir Cinturón', zh: '加长腰带收腰' }),
          prompt: pick(locale, {
            en: 'Add extra-long draped waist belt and tailored waist line',
            es: 'Añadir cinturón largo drapeado y cintura entallada',
            zh: '加一条自然垂坠的长腰带并微收腰线',
          }),
        },
        {
          label: pick(locale, { en: 'Micro-Pleats', es: 'Microplisado', zh: '立体压褶' }),
          prompt: pick(locale, {
            en: 'Add architectural micro-origami pleats along the drape',
            es: 'Añadir microplisado arquitectónico',
            zh: '加入建筑感立体放射压褶工艺',
          }),
        },
        {
          label: pick(locale, { en: 'Oversized Ease', es: 'Volumen Holgado', zh: '松弛大廓形' }),
          prompt: pick(locale, {
            en: 'Change silhouette to relaxed oversized architectural drape',
            es: 'Cambiar silueta a volumen holgado arquitectónico',
            zh: '改成更松弛舒展的大廓形垂坠剪裁',
          }),
        },
      ],
    },
    {
      id: 'hem',
      indexLabel: '04',
      title: pick(locale, {
        en: `Hem on ${heightLabel}`,
        es: `Largo en ${heightLabel}`,
        zh: `${heightLabel} 实穿衣长`,
      }),
      xPct: 48,
      yPct: hemY,
      specSummary: `${fit.hemZoneBuyerLabel} · ${pick(locale, { en: `Size ${fit.recommendedSize}`, es: `Talla ${fit.recommendedSize}`, zh: `推荐 ${fit.recommendedSize} 码` })}`,
      detailNote:
        fit.watchOuts[0] ||
        pick(locale, {
          en: `Balanced proportion on ${heightLabel} (${fit.confidenceScore}% match).`,
          es: `Proporción equilibrada en ${heightLabel} (${fit.confidenceScore}% ajuste).`,
          zh: `在 ${heightLabel} 身高上比例协调自然（${fit.confidenceScore}% 匹配）。`,
        }),
      actions: [
        ...(fit.autoTailorPrompt
          ? [
              {
                label: fit.autoTailorLabel || pick(locale, { en: 'Auto-Tailor Hem', es: 'Ajustar Largo', zh: '一键按身高改衣长' }),
                prompt: fit.autoTailorPrompt,
              },
            ]
          : []),
        {
          label: pick(locale, { en: 'Clean Midi', es: 'Largo Midi', zh: '利落中长款' }),
          prompt: pick(locale, {
            en: 'Change length to clean midi calf-grazing proportion',
            es: 'Cambiar largo a proporción midi limpia',
            zh: '衣长改成利落中长款比例',
          }),
        },
        {
          label: pick(locale, { en: 'Cropped Cut', es: 'Corte Corto', zh: '高腰短款' }),
          prompt: pick(locale, {
            en: 'Shorten to clean cropped high-waist proportion',
            es: 'Acortar a corte cropped cintura alta',
            zh: '改成干练高腰短款廓形',
          }),
        },
      ],
    },
  ];
}
