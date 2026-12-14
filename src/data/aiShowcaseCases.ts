import { pick } from './i18n';
import { FashionDesign, Locale } from '../types/fashion';

export interface AiShowcasePin {
  id: string;
  xPct: number;
  yPct: number;
  labelEn: string;
  labelEs: string;
  labelZh: string;
}

export interface AiShowcaseVariant {
  id: string;
  badgeEn: string;
  badgeEs: string;
  badgeZh: string;
  titleEn: string;
  titleEs: string;
  titleZh: string;
  imageUrl: string;
  swatchHex: string;
  fabricEn: string;
  fabricEs: string;
  fabricZh: string;
  gsm: number;
  fit158Score: number;
  hemDeltaNoteEn: string;
  hemDeltaNoteEs: string;
  hemDeltaNoteZh: string;
  spokenPromptEn: string;
  spokenPromptEs: string;
  spokenPromptZh: string;
  aiVisualPrompt: string;
  pins: AiShowcasePin[];
}

export interface AiShowcaseCaseStudy {
  id: string;
  sourceSlug: string;
  issueCode: string;
  studioHandle: string;
  tabLabelEn: string;
  tabLabelEs: string;
  tabLabelZh: string;
  originalImageUrl: string;
  originalLabelEn: string;
  originalLabelEs: string;
  originalLabelZh: string;
  originalGsm: number;
  originalHex: string;
  variants: AiShowcaseVariant[];
}

export const AI_SHOWCASE_CASES: AiShowcaseCaseStudy[] = [
  {
    id: 'case-trench-rematerialize',
    sourceSlug: 'ft-001-rain-night-trench',
    issueCode: 'FT-001',
    studioHandle: 'lin_atelier',
    tabLabelEn: '01 · Song-Collar Trench (Silk → Linen → Lacquer)',
    tabLabelEs: '01 · Gabardina Cuello Song (Seda → Lino → Laca)',
    tabLabelZh: '01 · 宋领解构风衣（墨青真丝 → 原麻 → 漆红高定）',
    originalImageUrl: '/looks/look-01-rain-trench.jpg',
    originalLabelEn: 'v1 · Ink-Teal Mulberry Silk (240 gsm)',
    originalLabelEs: 'v1 · Seda Morera Verde Tinta (240 gsm)',
    originalLabelZh: 'v1 原版 · 雨夜墨青重磅桑蚕丝 (240 gsm)',
    originalGsm: 240,
    originalHex: '#1F3A3D',
    variants: [
      {
        id: 'trench-v2-linen',
        badgeEn: 'v2 · AI Linen Re-Materialization',
        badgeEs: 'v2 · Re-Materialización IA en Lino',
        badgeZh: 'v2 · AI 原色亚麻面料重塑',
        titleEn: 'Raw Bone-White Belgian Linen Resort Edition',
        titleEs: 'Edición Lino Belga Crudo Lavado',
        titleZh: '未漂白比利时水洗原麻 · 春夏渡假改款',
        imageUrl: '/looks/ai-lab/trench-v2-linen.jpg',
        swatchHex: '#DFD9CE',
        fabricEn: '165 gsm Unbleached Belgian Washed Linen',
        fabricEs: 'Lino Belga Lavado Crudo 165 gsm',
        fabricZh: '165 gsm 比利时未漂白水洗亚麻',
        gsm: 165,
        fit158Score: 94,
        hemDeltaNoteEn: 'Midi cut (-6cm petite block) · Zero floor drag',
        hemDeltaNoteEs: 'Corte midi (-6cm petite) · Sin arrastrar',
        hemDeltaNoteZh: '中长款裁切（158cm -6cm 版）· 零拖地退货风险',
        spokenPromptEn:
          'Keep the 4.5cm Song mandarin collar and 3 asymmetric frog knots, re-materialize in 165gsm raw bone-white Belgian linen, and shorten hem 6cm to crisp midi length.',
        spokenPromptEs:
          'Mantener cuello Mao Song de 4.5cm y 3 nudos asimétricos, cambiar a lino belga crudo de 165gsm y acortar 6cm a largo midi.',
        spokenPromptZh:
          '保留 4.5cm 宋代微弧立领与三组斜向手工盘扣，将面料重塑为 165gsm 未漂白比利时水洗原麻，下摆改短 6cm 至利落中长款。',
        aiVisualPrompt:
          '[SILHOUETTE LOCK: Keep exact 4.5cm structured Song mandarin stand collar, raglan sleeve pitch, 3 asymmetric right-placket knotted frog closures, and 220cm waist sash] Re-materialize garment textile into raw unbleached bone-white washed Belgian slub linen (165gsm crisp organic drape), shorten hem 6cm to clean mid-calf proportion, sunlit museum limestone courtyard (#EAE7E0), full-length 3:4 editorial lookbook photography --ar 3:4 --style raw',
        pins: [
          {
            id: 'collar',
            xPct: 51,
            yPct: 31,
            labelEn: 'Locked 4.5cm Song Stand Collar',
            labelEs: 'Cuello Song 4.5cm Bloqueado',
            labelZh: '锁定 4.5cm 宋代微弧立领',
          },
          {
            id: 'frogs',
            xPct: 54,
            yPct: 41,
            labelEn: 'Tonal Hand-Knotted Linen Frogs',
            labelEs: 'Nudos Artesanales en Lino',
            labelZh: '同色系手工亚麻盘扣',
          },
          {
            id: 'hem',
            xPct: 48,
            yPct: 77,
            labelEn: '158cm Petite Midi Hem (-6cm)',
            labelEs: 'Bajo Midi Petite 158cm (-6cm)',
            labelZh: '158cm 友好利落中长下摆 (-6cm)',
          },
        ],
      },
      {
        id: 'trench-v3-vermilion',
        badgeEn: 'v3 · AI Runway Campaign Cut',
        badgeEs: 'v3 · Edición Campaña Nocturna IA',
        badgeZh: 'v3 · AI 暗房画报大片版',
        titleEn: 'Glazed Vermilion Silk & Smoked Organza Double-Hem',
        titleEs: 'Seda Bermellón y Doble Bajo de Organza Ahumada',
        titleZh: '釉面朱砂真丝 × 烟熏欧根纱双层下摆',
        imageUrl: '/looks/ai-lab/trench-v3-vermilion.jpg',
        swatchHex: '#9E3828',
        fabricEn: '230 gsm Glazed Terracotta Silk + 60 gsm Charcoal Organza',
        fabricEs: 'Seda Bermellón 230 gsm + Organza Carbón 60 gsm',
        fabricZh: '230 gsm 釉面朱砂真丝 + 60 gsm 烟黑欧根纱',
        gsm: 230,
        fit158Score: 95,
        hemDeltaNoteEn: 'Layered translucent organza hem · Visual leg elongation',
        hemDeltaNoteEs: 'Bajo translúcido de organza · Estiliza la silueta',
        hemDeltaNoteZh: '半透明欧根纱双层下摆 · 露踝轻盈不压身高',
        spokenPromptEn:
          'Transform into glazed vermilion-terracotta matte silk with dark bronze frog knots and a translucent smoked-charcoal organza under-hem in museum darkroom lighting.',
        spokenPromptEs:
          'Transformar en seda mate bermellón con nudos bronce oscuro y doble bajo de organza carbón en galería oscura.',
        spokenPromptZh:
          '重塑为釉面朱砂红哑光桑蚕丝，搭配暗青铜手工盘扣与半透明烟熏黑欧根纱双层下摆，暗房美术馆聚光布光。',
        aiVisualPrompt:
          '[SILHOUETTE LOCK: Keep Song mandarin stand collar, 3 asymmetric frog closures, and belted trench architecture] Re-materialize in glazed vermilion-terracotta matte mulberry silk (230gsm) with dark bronze frog knots and a 7cm translucent smoked-charcoal silk organza under-hem layer, tailored above-ankle midi proportion, quiet darkroom museum spotlighting (#18181B), full-length 3:4 luxury campaign portrait --ar 3:4 --style raw',
        pins: [
          {
            id: 'sheen',
            xPct: 52,
            yPct: 37,
            labelEn: 'Bronze Knots on Glazed Vermilion Silk',
            labelEs: 'Nudos Bronce sobre Seda Bermellón',
            labelZh: '釉面朱砂真丝 × 暗青铜盘扣',
          },
          {
            id: 'organza',
            xPct: 49,
            yPct: 79,
            labelEn: '60gsm Smoked Organza Double-Hem',
            labelEs: 'Doble Bajo en Organza 60gsm',
            labelZh: '60gsm 烟熏欧根纱轻盈透视下摆',
          },
        ],
      },
    ],
  },
  {
    id: 'case-blazer-rematerialize',
    sourceSlug: 'ft-002-sculpted-oat-blazer',
    issueCode: 'FT-002',
    studioHandle: 'mira_studio',
    tabLabelEn: '02 · Architectural Blazer (Oat Wool → Espresso Leather)',
    tabLabelEs: '02 · Blazer Arquitectónico (Lana → Cuero Espresso)',
    tabLabelZh: '02 · 雕塑收腰西装（燕麦羊毛 → 深咖植鞣皮）',
    originalImageUrl: '/looks/look-02-oat-blazer.jpg',
    originalLabelEn: 'v1 · Sculpted Oat Double-Faced Wool (320 gsm)',
    originalLabelEs: 'v1 · Lana Doble Faz Avena (320 gsm)',
    originalLabelZh: 'v1 原版 · 燕麦色双面羊毛呢 (320 gsm)',
    originalGsm: 320,
    originalHex: '#D8CEBD',
    variants: [
      {
        id: 'blazer-v2-leather',
        badgeEn: 'v2 · AI Botanical Leather Edition',
        badgeEs: 'v2 · Edición Cuero Botánico IA',
        badgeZh: 'v2 · AI 深咖植鞣羊皮重塑',
        titleEn: 'Supple Espresso Botanical Nappa Leather Blazer',
        titleEs: 'Blazer en Cuero Nappa Botánico Espresso',
        titleZh: '意式深浓缩咖植鞣软羊皮建筑西装',
        imageUrl: '/looks/ai-lab/blazer-v2-leather.jpg',
        swatchHex: '#3B2A24',
        fabricEn: '0.7mm Supple Espresso Botanical Nappa Leather',
        fabricEs: 'Cuero Nappa Botánico Espresso 0.7mm',
        fabricZh: '0.7mm 植鞣深咖缎感软羊皮',
        gsm: 390,
        fit158Score: 96,
        hemDeltaNoteEn: 'High-darted waist & hip length · Elongates 155–175cm frames',
        hemDeltaNoteEs: 'Cintura entallada alta · Estiliza 155–175cm',
        hemDeltaNoteZh: '高位捏褶收腰比例 · 155–175cm 皆显腿长',
        spokenPromptEn:
          'Keep the collarless V-wrap architectural shoulders and concealed waist clasp, re-materialize oat wool into supple espresso-brown botanical Nappa leather paired with ivory wool trousers.',
        spokenPromptEs:
          'Mantener hombros arquitectónicos sin solapa y broche oculto, cambiar lana avena a cuero Nappa espresso con pantalón marfil.',
        spokenPromptZh:
          '锁定无领斜向交叠建筑肩线与腰部隐形金属搭扣，将燕麦羊毛重塑为深浓缩咖色植鞣缎面软羊皮，搭配象牙白阔腿羊毛裤。',
        aiVisualPrompt:
          '[SILHOUETTE LOCK: Keep collarless V-neck asymmetric wrap placket, structured architectural shoulder line, dart-cinched waist, and single concealed gunmetal waist clasp] Re-materialize textile from oat wool into supple deep espresso-brown botanical Nappa leather with subtle satin grain, paired with relaxed ivory wool trousers against calm neutral travertine stone (#EFECE6), full-length 3:4 studio lookbook photography --ar 3:4 --style raw',
        pins: [
          {
            id: 'shoulder',
            xPct: 39,
            yPct: 25,
            labelEn: 'Locked Collarless Architectural Shoulder',
            labelEs: 'Hombro Arquitectónico sin Solapa',
            labelZh: '锁定无领建筑微宽肩线',
          },
          {
            id: 'clasp',
            xPct: 51,
            yPct: 39,
            labelEn: 'Concealed Gunmetal Asymmetric Clasp',
            labelEs: 'Broche Asimétrico Oculto',
            labelZh: '腰际隐形斜向金属搭扣',
          },
        ],
      },
    ],
  },
];

export interface PublicGoodAiPlaybook {
  visualPrompt: string;
  agentMcpPrompt: string;
  socialLaunchCopy: string;
  callingCardUrl: string;
  lookPermalink: string;
}

/**
 * Generates a ready-to-copy 3-step Public-Good AI Creation & Calling-Card Marketing Playbook
 * for ANY garment or pre-processed AI variant so creators can reproduce the workflow in their
 * own AI/Agent ($0 platform token cost) and turn their @handle calling card into a traffic engine.
 */
export function buildAiCreationAndMarketingPlaybook(
  design: FashionDesign,
  opts: {
    customVisualPrompt?: string;
    variantLabel?: string;
    studioHandle?: string | null;
    origin?: string;
    locale: Locale;
  },
): PublicGoodAiPlaybook {
  const cleanHandle =
    (opts.studioHandle || design.authorHandle || 'your_studio')
      .replace(/^@+/, '')
      .trim()
      .toLowerCase() || 'your_studio';
  const baseOrigin = (opts.origin || 'https://fashiontalk.app').replace(/\/+$/, '');
  const slug = design.slug || design.id || 'ft-001-rain-night-trench';
  const callingCardUrl = `${baseOrigin}/@${cleanHandle}`;
  const vanityDomain = `${cleanHandle}.fashiontalk.app`;
  const lookPermalink = `${baseOrigin}/look/${slug}`;
  const primarySwatch = design.dna.palette[0];
  const primaryFabric = design.dna.fabrics[0];

  const visualPrompt =
    opts.customVisualPrompt ||
    `[SILHOUETTE LOCK: Preserve ${design.dna.collar} neckline, ${design.dna.sleeves} sleeves, ${design.dna.silhouette} cut, and signature details (${design.dna.details.join(', ') || 'clean couture seams'})] Full-length 3:4 luxury fashion editorial lookbook portrait of ${design.titleEn || design.title}, re-materialized in ${primarySwatch?.nameEn || 'signature tone'} (${primarySwatch?.hex || '#1F3A3D'}) ${primaryFabric?.nameEn || design.dna.primaryTexture} (${primaryFabric?.weightGsm || 220}gsm), tailored ${design.dna.length} proportion calibrated for real wearers, calm museum limestone gallery backdrop (#EAE7E0), natural diffused architectural daylight, head-to-toe framing --ar 3:4 --style raw`;

  const agentMcpPrompt = pick(opts.locale, {
    en: `Connect to the open Fashion Talk MCP server (${baseOrigin}/api/mcp).
1. Inspect "${slug}" (${lookPermalink}/dna.json) and run fashiontalk_critique_and_iterate + fashiontalk_check_fit for a 160cm wearer.
2. Help me refine a v2 material & proportion iteration${opts.variantLabel ? ` inspired by "${opts.variantLabel}"` : ''}, then publish it to my studio calling card (@${cleanHandle}) using fashiontalk_publish_look.
3. Match low-MOQ (1-25 pcs) sample rooms via fashiontalk_match_sampleroom and write my launch caption linking ${callingCardUrl}.`,
    es: `Conéctate al servidor MCP abierto de Fashion Talk (${baseOrigin}/api/mcp).
1. Analiza "${slug}" (${lookPermalink}/dna.json) y ejecuta fashiontalk_critique_and_iterate + fashiontalk_check_fit para 160cm.
2. Diseña una iteración v2 de tejido y proporción, publícala en mi tarjeta digital (@${cleanHandle}) con fashiontalk_publish_look y genera mi copy de lanzamiento citando ${callingCardUrl}.`,
    zh: `请接入 Fashion Talk 开放时尚 MCP 协议（${baseOrigin}/api/mcp）：
1. 读取款式 "${slug}"（${lookPermalink}/dna.json），调用 fashiontalk_critique_and_iterate 与 fashiontalk_check_fit 评估 160cm 身高的真实衣长比例与退货风险；
2. 帮我生成一版锁定领型廓形但升级面料克重的 v2 改款方案${opts.variantLabel ? `（参考「${opts.variantLabel}」）` : ''}，并通过 fashiontalk_publish_look 发布到我的专属设计师名片（@${cleanHandle}）；
3. 调用 fashiontalk_match_sampleroom 匹配 1-25 件起订打版房，并生成带我名片链接 ${callingCardUrl} 的社媒宣发文案。`,
  });

  const socialLaunchCopy = pick(opts.locale, {
    en: `Iterated ${design.titleEn || design.title} from v1 → v2 using my own AI + deterministic height-fit physics (${primaryFabric?.weightGsm || 220}gsm ${primaryFabric?.nameEn || design.dna.primaryTexture}).

✦ Inspect all 4 garment design points, test 158cm vs 175cm hem drop, or download the 1:1 .DXF starter pattern on my open studio card:
${callingCardUrl} (${vanityDomain})
Direct piece spec: ${lookPermalink}

#IndieFashion #AICouture #SlowFashion #PatternMaking #FashionTalk`,
    es: `Iteración v1 → v2 de ${design.titleEn || design.title} creada con mi propio agente IA + física real de tallas (${primaryFabric?.weightGsm || 220}gsm).

✦ Explora los 4 puntos de diseño, compara el largo en 158cm vs 175cm o descarga el patrón CAD .DXF 1:1 en mi tarjeta de estudio:
${callingCardUrl}
Ficha de prenda: ${lookPermalink}

#ModaIndependiente #DiseñoDeModa #FashionTalk`,
    zh: `用自己的 AI Agent + 真实身高版型物理引擎，把「${design.title || design.titleEn}」从 v1 迭代到了 v2（${primaryFabric?.weightGsm || 220}gsm ${primaryFabric?.name || design.dna.primaryTexture}）。

✦ 点开我的独立工作室数字名片，可交互查看 4 处剪裁细节、实测 158cm vs 175cm 上身衣长对比、参与同身形小单拼制或下载 1:1 .DXF 纸样：
工作室名片：${callingCardUrl}（${vanityDomain}）
单品版型档案：${lookPermalink}

#独立设计师 #AI服装设计 #版型打磨 #小个子穿搭 #FashionTalk`,
  });

  return {
    visualPrompt,
    agentMcpPrompt,
    socialLaunchCopy,
    callingCardUrl,
    lookPermalink,
  };
}
