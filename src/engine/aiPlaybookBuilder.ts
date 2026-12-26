import { pick } from '../data/i18n';
import { FashionDesign, Locale } from '../types/fashion';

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
