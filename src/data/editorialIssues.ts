import { pick } from './i18n';
import { FashionDesign, Locale } from '../types/fashion';

export type EditorialIssueId = 'issue-01' | 'issue-02' | 'issue-03';

export interface EditorialIssueDrop {
  id: EditorialIssueId;
  code: string;
  badgeEn: string;
  badgeEs: string;
  badgeZh: string;
  titleEn: string;
  titleEs: string;
  titleZh: string;
  subtitleEn: string;
  subtitleEs: string;
  subtitleZh: string;
  behindTheSeamEn: string;
  behindTheSeamEs: string;
  behindTheSeamZh: string;
  voiceNarrationEn: string;
  voiceNarrationEs: string;
  voiceNarrationZh: string;
  climateTagEn: string;
  climateTagEs: string;
  climateTagZh: string;
  accentHex: string;
  curatedSlugs: string[];
  matchTextures: string[];
  matchCategories: string[];
}

export const EDITORIAL_ISSUES: EditorialIssueDrop[] = [
  {
    id: 'issue-01',
    code: 'ISSUE 01',
    badgeEn: 'Issue 01 · Rainy Metropolis',
    badgeEs: 'Issue 01 · Metrópolis Lluviosa',
    badgeZh: '第 01 期 · 雨夜都市特辑',
    titleEn: 'Rainy Metropolis × Neo-Eastern Silk Architecture',
    titleEs: 'Metrópolis Bajo Lluvia × Seda Arquitectónica Neo-Oriental',
    titleZh: '雨夜都市 × 新东方重磅真丝与轻纱建筑感',
    subtitleEn:
      'How 240gsm matte mulberry silk and 62gsm translucent organza hold structural poise under neon rain.',
    subtitleEs:
      'Cómo la seda mate de 240gsm y la organza translúcida mantienen estructura bajo la lluvia nocturna.',
    subtitleZh:
      '当 240g 哑光重磅桑蚕丝遇上 62g 半透明欧根纱：在雨夜霓虹与美术馆长廊之间寻找骨感与飘逸的平衡。',
    behindTheSeamEn:
      'Behind the Seam: Fast fashion treats sheer fabrics as disposable overlays. These four independent studios pair heavyweight matte silk or vegetable-tanned lambskin skeletons with mist-weight organza hems so garments move like ink in water without losing shoulder line.',
    behindTheSeamEs:
      'Detrás de la Costura: Cuatro estudios independientes combinan estructuras firmes en seda mate o piel curtida vegetal con bajos de organza ligera que fluyen al caminar.',
    behindTheSeamZh:
      '幕后工艺手记：快时尚往往把薄纱做成廉价装饰，而本期精选的 4 家独立工作室以高克重真丝或植鞣羊皮建立立领与肩线骨架，再在下摆拼接轻如雾气的欧根纱与微压褶，行走时如水墨晕开却绝不塌肩。',
    voiceNarrationEn:
      'Issue Zero One: Rainy Metropolis. Notice how heavy matte silk anchors the mandarin collar and shoulder, while sheer organza lets the hem float through wet city streets.',
    voiceNarrationEs:
      'Edición Uno: Metrópolis lluviosa. La seda mate pesada sostiene el cuello y los hombros mientras la organza flota al caminar.',
    voiceNarrationZh:
      '欢迎来到第一期策展特辑：雨夜都市。留意重磅哑光真丝如何撑起宋代立领与肩部骨架，而下摆轻盈的欧根纱在夜色行走间自然浮动。',
    climateTagEn: '12°C–18°C · Evening Rain & Gallery Transit',
    climateTagEs: '12°C–18°C · Lluvia Nocturna y Galerías',
    climateTagZh: '12°C–18°C · 春秋雨夜与看展通勤',
    accentHex: '#1F3A3D',
    curatedSlugs: [
      'ft-001-rain-night-trench',
      'ft-004-refracted-crimson-dress',
      'ft-008-smoked-plum-organza',
      'ft-007-obsidian-leather-coat',
    ],
    matchTextures: ['silk', 'organza', 'leather'],
    matchCategories: ['trench', 'dress'],
  },
  {
    id: 'issue-02',
    code: 'ISSUE 02',
    badgeEn: 'Issue 02 · Proportion Rescue',
    badgeEs: 'Issue 02 · Rescate de Proporción',
    badgeZh: '第 02 期 · 身高比例救星',
    titleEn: '158cm to 182cm: Ending the 180cm Studio Model Illusion',
    titleEs: 'De 158cm a 182cm: Fin a la Ilusión del Modelo de 180cm',
    titleZh: '告别 180cm 模特图错觉：小个子与高挑身形的比例重构',
    subtitleEn:
      'Cropped origami baffles, cinched architectural blazers, and hem-calibrated trenches built to prevent online size returns.',
    subtitleEs:
      'Chaquetas cortas arquitectónicas, blazers entallados y gabardinas calibradas para evitar devoluciones por largo.',
    subtitleZh:
      '为什么网购大衣退货率高达 35%？本期聚焦高腰折纸短夹克、立体收腰西装与可一键改衣长的黄金比例单品。',
    behindTheSeamEn:
      'Behind the Seam: 35% of independent fashion returns happen because a coat photographed on a 180cm model drops 11cm lower on a 158cm buyer. Click any piece in this issue and run the "Will It Drag?" 158cm vs 175cm check before ordering or remixing.',
    behindTheSeamEs:
      'Detrás de la Costura: El 35% de las devoluciones ocurren porque un abrigo fotografiado en 180cm cae 11cm más abajo en 158cm. Prueba el comparador 158cm vs 175cm en cada pieza.',
    behindTheSeamZh:
      '幕后工艺手记：线上买独立设计师品牌最痛的点，就是 180cm 模特穿到小腿肚的大衣，158cm 买家穿上直接拖地。点开本期任意单品，一键运行「158cm vs 175cm 拖地实测」，或直接把衣长改成利落中长款。',
    voiceNarrationEn:
      'Issue Zero Two: Proportion Rescue. Every silhouette here is selected to test real waist-to-hem geometry across 158 centimeter petite frames and 175 centimeter tall frames.',
    voiceNarrationEs:
      'Edición Dos: Rescate de proporción. Comprueba cómo cambia la caída real entre 158 centímetros y 175 centímetros antes de comprar.',
    voiceNarrationZh:
      '第二期特辑：身高比例救星。这里精选了最考验腰线与下摆落点的四件廓形单品，让你买前一眼看清 158 厘米与 175 厘米的真实上身差异。',
    climateTagEn: '4°C–20°C · Calibrated Waist & Hem Geometry',
    climateTagEs: '4°C–20°C · Geometría de Cintura y Bajo',
    climateTagZh: '4°C–20°C · 黄金腰线与防拖地剪裁',
    accentHex: '#B54332',
    curatedSlugs: [
      'ft-003-alpine-mist-shell',
      'ft-002-sculpted-oat-blazer',
      'ft-010-silver-origami-puffer',
      'ft-001-rain-night-trench',
    ],
    matchTextures: ['techwear'],
    matchCategories: ['jacket', 'blazer'],
  },
  {
    id: 'issue-03',
    code: 'ISSUE 03',
    badgeEn: 'Issue 03 · Raw Natural GSM',
    badgeEs: 'Issue 03 · Fibras Naturales GSM',
    badgeZh: '第 03 期 · 天然原纤与静奢克重',
    titleEn: 'Quiet Limestone: Washed Linen, 3-Gauge Cashmere & Raw Selvedge',
    titleEs: 'Caliza Silenciosa: Lino Lavado, Cashmere y Denim Crudo',
    titleZh: '静奢石灰岩：比利时水洗亚麻、3 针精梳羊绒与赤耳原牛',
    subtitleEn:
      'Zero loud logos — tactile natural fibers graded from 155gsm coastal breathability to 440gsm upcycled structure.',
    subtitleEs:
      'Sin logotipos ruidosos: fibras naturales desde lino costero de 155gsm hasta denim reciclado de 440gsm.',
    subtitleZh:
      '不靠浮夸 Logo，只凭 155g 海风亚麻、310g 高支精纺美利奴、365g 粗针羊绒与 440g 再造赤耳丹宁本身说话。',
    behindTheSeamEn:
      'Behind the Seam: When fabric GSM is honest, silhouettes age gracefully for a decade. Explore how fiber weight shapes drape — from airy 155gsm linen bell sleeves to structured 440gsm selvedge patchwork topstitched in copper thread.',
    behindTheSeamEs:
      'Detrás de la Costura: Cuando el gramaje del tejido es honesto, la prenda envejece con carácter durante diez años.',
    behindTheSeamZh:
      '幕后工艺手记：真正耐穿十年的衣服，核心都在诚实的面料克重里。从 155g 随海风呼吸的亚麻真丝衬衫，到 440g 双针赤铜明线加固的回收原牛大衣，点开即可细看每一处纱线配比。',
    voiceNarrationEn:
      'Issue Zero Three: Quiet Limestone and Raw Natural Fibers. From 155 gram washed Belgian linen to 440 gram upcycled selvedge denim, feel how fabric weight dictates silhouette.',
    voiceNarrationEs:
      'Edición Tres: Fibras naturales. Desde lino belga lavado de 155 gramos hasta mezclilla reciclada de 440 gramos.',
    voiceNarrationZh:
      '第三期特辑：静奢石灰岩与天然原纤。从 155 克比利时水洗亚麻到 440 克可持续再造赤耳单宁，感受克重如何决定一件衣服的灵魂。',
    climateTagEn: '8°C–28°C · Breathable Natural Fiber Span',
    climateTagEs: '8°C–28°C · Rango de Fibras Naturales',
    climateTagZh: '8°C–28°C · 全季天然材质呼吸跨度',
    accentHex: '#555E4A',
    curatedSlugs: [
      'ft-006-moonlight-linen-shirt',
      'ft-009-moss-ribbed-knit',
      'ft-005-upcycled-indigo-coat',
      'ft-002-sculpted-oat-blazer',
    ],
    matchTextures: ['linen', 'knit', 'denim', 'wool'],
    matchCategories: ['shirt', 'hoodie', 'coat'],
  },
];

export function getEditorialIssueById(id: string | null | undefined): EditorialIssueDrop | null {
  if (!id || id === 'all') return null;
  return EDITORIAL_ISSUES.find((iss) => iss.id === id) ?? null;
}

export function filterLooksByEditorialIssue(
  looks: FashionDesign[],
  issueId: EditorialIssueId | 'all',
): FashionDesign[] {
  if (issueId === 'all') return looks;
  const issue = getEditorialIssueById(issueId);
  if (!issue) return looks;

  return looks.filter((look) => {
    if (look.editorialIssue === issue.id) return true;
    if (look.slug && issue.curatedSlugs.includes(look.slug)) return true;
    // Also surface fresh community/user creations that match the issue's curatorial DNA
    if (!look.isCommunitySeed && !look.slug?.startsWith('ft-0')) {
      return (
        issue.matchTextures.includes(look.dna.primaryTexture) ||
        issue.matchCategories.includes(look.dna.category)
      );
    }
    return false;
  });
}

export function localizeEditorialIssue(issue: EditorialIssueDrop, locale: Locale) {
  return {
    badge: pick(locale, { en: issue.badgeEn, es: issue.badgeEs, zh: issue.badgeZh }),
    title: pick(locale, { en: issue.titleEn, es: issue.titleEs, zh: issue.titleZh }),
    subtitle: pick(locale, { en: issue.subtitleEn, es: issue.subtitleEs, zh: issue.subtitleZh }),
    behindTheSeam: pick(locale, {
      en: issue.behindTheSeamEn,
      es: issue.behindTheSeamEs,
      zh: issue.behindTheSeamZh,
    }),
    voiceNarration: pick(locale, {
      en: issue.voiceNarrationEn,
      es: issue.voiceNarrationEs,
      zh: issue.voiceNarrationZh,
    }),
    climateTag: pick(locale, {
      en: issue.climateTagEn,
      es: issue.climateTagEs,
      zh: issue.climateTagZh,
    }),
  };
}
