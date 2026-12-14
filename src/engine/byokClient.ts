import {
  BYOKConfig,
  GarmentDNA,
  Locale,
} from '../types/fashion';
import { buildImagePromptFromDNA, LocalNluResult, parseVoiceDesign } from './fashionNlu';

export const DEFAULT_BYOK_CONFIG: BYOKConfig = {
  provider: 'local',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  chatModel: 'gpt-4o-mini',
  imageModel: 'gpt-image-1',
  enableImageGen: false,
  customAgentUrl: '',
  customAgentHeaders: '',
  authorHandle: '@atelier_guest',
};

export interface ProviderPreset {
  id: string;
  name: string;
  nameZh: string;
  badge: string;
  provider: BYOKConfig['provider'];
  baseUrl: string;
  chatModel: string;
  imageModel: string;
  noteZh: string;
  noteEn: string;
  keyUrl?: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'local',
    name: 'Zero-Key Atelier Engine',
    nameZh: '内置零 Key 时尚引擎（免费默认）',
    badge: '¥0 · Instant',
    provider: 'local',
    baseUrl: '',
    chatModel: 'local-fashion-nlu-v1',
    imageModel: '',
    noteZh: '无需配置任何 Key，直接在本地解析双语时尚语音并实时渲染高定草图与工艺单。',
    noteEn: 'Zero setup required. Parses bilingual voice briefs locally and renders live couture flat sketches.',
  },
  {
    id: 'gemini',
    name: 'Google Gemini API',
    nameZh: 'Google Gemini（提供免费额度）',
    badge: 'Free Tier',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    chatModel: 'gemini-2.5-flash',
    imageModel: 'imagen-3.0-generate-002',
    noteZh: '最推荐公益玩家使用：Google AI Studio 提供慷慨免费 API 额度，直连浏览器生效。',
    noteEn: 'Great for zero-cost makers: Google AI Studio offers a generous free tier directly from the browser.',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    nameZh: 'DeepSeek 深度求索',
    badge: 'Ultra Low Cost',
    provider: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    chatModel: 'deepseek-chat',
    imageModel: '',
    noteZh: '中文时尚语境理解极佳，价格极低（OpenAI 兼容协议）。生图可配合外部工具或贴图。',
    noteEn: 'Strong Chinese fashion nuance at ultra-low cost via OpenAI-compatible API.',
    keyUrl: 'https://platform.deepseek.com',
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow (硅基流动)',
    nameZh: '硅基流动 SiliconFlow（支持 FLUX 生图）',
    badge: 'Chat + FLUX',
    provider: 'openai-compatible',
    baseUrl: 'https://api.siliconflow.cn/v1',
    chatModel: 'Qwen/Qwen2.5-7B-Instruct',
    imageModel: 'black-forest-labs/FLUX.1-schnell',
    noteZh: '国内直连友好，同时支持开源大模型对话与 FLUX 时尚大片生图。',
    noteEn: 'Fast endpoint supporting both open chat models and FLUX fashion photo generation.',
    keyUrl: 'https://cloud.siliconflow.cn',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    nameZh: 'OpenRouter（多模型聚合 / 含免费模型）',
    badge: 'Multi-Model',
    provider: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    chatModel: 'google/gemini-2.0-flash-exp:free',
    imageModel: '',
    noteZh: '一把 Key 切换 Claude / Gemini / GPT / Llama，且内置多款免费实验模型。',
    noteEn: 'One key for Claude, Gemini, GPT, and free experimental models.',
    keyUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    nameZh: 'OpenAI (GPT + gpt-image-1)',
    badge: 'Chat + Image',
    provider: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    chatModel: 'gpt-4o-mini',
    imageModel: 'dall-e-3',
    noteZh: '完整支持服装创意总监对话与高清杂志大片渲染。',
    noteEn: 'Full fashion director reasoning plus high-res editorial image generation.',
  },
  {
    id: 'ollama',
    name: 'Local Ollama',
    nameZh: '本地 Ollama（100% 离线私有）',
    badge: 'Local Privacy',
    provider: 'openai-compatible',
    baseUrl: 'http://localhost:11434/v1',
    chatModel: 'qwen2.5:7b',
    imageModel: '',
    noteZh: '连接你自己电脑运行的本地模型（需开启 OLLAMA_ORIGINS=* 允许浏览器跨域）。',
    noteEn: 'Connect to models running on your own machine (enable OLLAMA_ORIGINS=* for CORS).',
  },
  {
    id: 'custom-agent',
    name: 'Custom Agent Webhook',
    nameZh: '接入你自己的 AI Agent (Webhook 协议)',
    badge: 'BYO-Agent',
    provider: 'custom-agent',
    baseUrl: '',
    chatModel: '',
    imageModel: '',
    noteZh: '开发者可将自己的 Coze / Dify / LangGraph / MCP Bridge 封装为 HTTP 接口接入工坊。',
    noteEn: 'Plug in your own Coze, Dify, LangGraph, or custom fashion agent via our open JSON webhook.',
  },
];

const SYSTEM_PROMPT = `You are the Creative Director of "Fashion Talk (声织)", an avant-garde yet wearable couture & editorial fashion atelier.
Given the user's spoken fashion idea (and optional previous garment DNA JSON), output ONLY a valid JSON object (no markdown fences) with this exact shape:
{
  "title": "Poetic Chinese editorial garment title (6-14 chars)",
  "titleEn": "Poetic English editorial garment title (3-6 words)",
  "directorReply": "Warm, insightful 2-3 sentence fashion director response in the user's language explaining what you designed or refined",
  "diffSummary": ["Short bullet of change 1", "Short bullet of change 2"],
  "dna": {
    "category": "trench|blazer|jacket|dress|coat|shirt|hoodie|vest",
    "silhouette": "oversized|tailored|architectural|draped|cropped",
    "collar": "mandarin|lapel|funnel|asymmetric|hooded|v-neck|crew",
    "sleeves": "wide|structured|raglan|bell|fitted|sleeveless",
    "length": "cropped|hip|midi|maxi",
    "primaryTexture": "silk|wool|denim|organza|techwear|leather|linen|knit",
    "palette": [
      {"name":"中文色名","nameEn":"English Name","hex":"#1E3A3A","role":"primary"},
      {"name":"中文色名","nameEn":"English Name","hex":"#A5B2B5","role":"secondary"},
      {"name":"中文色名","nameEn":"English Name","hex":"#C83E2B","role":"accent"}
    ],
    "fabrics": [
      {"name":"中文面料","nameEn":"English Fabric","percentage":70,"texture":"silk","weightGsm":230},
      {"name":"中文副面料","nameEn":"English Trim","percentage":30,"texture":"organza","weightGsm":70}
    ],
    "details": ["frog-buttons","zipper","belt","pleats","cargo-pockets","asymmetric-hem","layered-panel","embroidery","cutout","raw-edge"],
    "styleTags": ["tag1","tag2","tag3"],
    "season": "AW / 跨季",
    "occasion": "Occasion description",
    "constructionNotes": ["Concrete tailoring note 1", "Concrete tailoring note 2", "Concrete tailoring note 3"],
    "stylingNotes": "Concise styling suggestion",
    "imagePrompt": "Rich English high-fashion editorial photo prompt for Midjourney/Flux/Imagen --ar 3:4"
  }
}
Keep details array to 2-4 most fitting items from the allowed enum. Keep hex colors tasteful editorial fashion shades.`;

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  try {
    return JSON.parse(rawText);
  } catch {
    const start = rawText.indexOf('{');
    const end = rawText.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(rawText.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function mergeSafeDna(candidate: Partial<GarmentDNA> | undefined, fallback: GarmentDNA, utterance: string): GarmentDNA {
  if (!candidate) return fallback;
  const validCategories = ['trench', 'blazer', 'jacket', 'dress', 'coat', 'shirt', 'hoodie', 'vest'];
  const validSilhouettes = ['oversized', 'tailored', 'architectural', 'draped', 'cropped'];
  const validCollars = ['mandarin', 'lapel', 'funnel', 'asymmetric', 'hooded', 'v-neck', 'crew'];
  const validSleeves = ['wide', 'structured', 'raglan', 'bell', 'fitted', 'sleeveless'];
  const validLengths = ['cropped', 'hip', 'midi', 'maxi'];
  const validTextures = ['silk', 'wool', 'denim', 'organza', 'techwear', 'leather', 'linen', 'knit'];
  const validDetails = [
    'frog-buttons', 'zipper', 'belt', 'pleats', 'cargo-pockets',
    'asymmetric-hem', 'layered-panel', 'embroidery', 'cutout', 'raw-edge',
  ];

  const merged: GarmentDNA = {
    category: validCategories.includes(String(candidate.category))
      ? (candidate.category as GarmentDNA['category'])
      : fallback.category,
    silhouette: validSilhouettes.includes(String(candidate.silhouette))
      ? (candidate.silhouette as GarmentDNA['silhouette'])
      : fallback.silhouette,
    collar: validCollars.includes(String(candidate.collar))
      ? (candidate.collar as GarmentDNA['collar'])
      : fallback.collar,
    sleeves: validSleeves.includes(String(candidate.sleeves))
      ? (candidate.sleeves as GarmentDNA['sleeves'])
      : fallback.sleeves,
    length: validLengths.includes(String(candidate.length))
      ? (candidate.length as GarmentDNA['length'])
      : fallback.length,
    primaryTexture: validTextures.includes(String(candidate.primaryTexture))
      ? (candidate.primaryTexture as GarmentDNA['primaryTexture'])
      : fallback.primaryTexture,
    palette:
      Array.isArray(candidate.palette) && candidate.palette.length >= 2
        ? candidate.palette.slice(0, 3)
        : fallback.palette,
    fabrics:
      Array.isArray(candidate.fabrics) && candidate.fabrics.length >= 1
        ? candidate.fabrics.slice(0, 3)
        : fallback.fabrics,
    details:
      Array.isArray(candidate.details) && candidate.details.length > 0
        ? (candidate.details.filter((d) => validDetails.includes(String(d))) as GarmentDNA['details'])
        : fallback.details,
    styleTags:
      Array.isArray(candidate.styleTags) && candidate.styleTags.length > 0
        ? candidate.styleTags.slice(0, 4).map(String)
        : fallback.styleTags,
    season: candidate.season || fallback.season,
    occasion: candidate.occasion || fallback.occasion,
    constructionNotes:
      Array.isArray(candidate.constructionNotes) && candidate.constructionNotes.length > 0
        ? candidate.constructionNotes.slice(0, 4).map(String)
        : fallback.constructionNotes,
    stylingNotes: candidate.stylingNotes || fallback.stylingNotes,
    imagePrompt: candidate.imagePrompt || buildImagePromptFromDNA(fallback, utterance),
  };

  if (merged.details.length === 0) merged.details = fallback.details;
  return merged;
}

export interface DirectorExecutionResult extends LocalNluResult {
  engineUsed: BYOKConfig['provider'];
  generatedImageUrl?: string;
  fallbackNotice?: string;
}

export async function runFashionDirector(
  utterance: string,
  prevDna: GarmentDNA | null,
  config: BYOKConfig,
  locale: Locale,
): Promise<DirectorExecutionResult> {
  // Always compute local baseline as instant deterministic fallback
  const localBaseline = parseVoiceDesign(utterance, prevDna, locale);

  if (config.provider === 'local') {
    return { ...localBaseline, engineUsed: 'local' };
  }

  const userPayload = prevDna
    ? `Previous Garment DNA:\n${JSON.stringify(prevDna)}\n\nUser spoken refinement (${locale}): "${utterance}"`
    : `User spoken initial fashion vision (${locale}): "${utterance}"`;

  try {
    let rawJsonText = '';
    let customImg: string | undefined;

    if (config.provider === 'gemini') {
      if (!config.apiKey.trim()) {
        throw new Error(locale === 'zh' ? '请先在「自带 Agent」填写你的 Gemini API Key' : 'Please add your Gemini API key first.');
      }
      const model = config.chatModel.trim() || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: userPayload }] }],
          generationConfig: {
            temperature: 0.75,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Gemini HTTP ${res.status}: ${errBody.slice(0, 160)}`);
      }
      const data = await res.json();
      rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (config.provider === 'openai-compatible') {
      const base = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (config.apiKey.trim()) {
        headers.Authorization = `Bearer ${config.apiKey.trim()}`;
      }
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: config.chatModel.trim() || 'gpt-4o-mini',
          temperature: 0.75,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPayload },
          ],
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`API HTTP ${res.status}: ${errBody.slice(0, 160)}`);
      }
      const data = await res.json();
      rawJsonText = data?.choices?.[0]?.message?.content || '';
    } else if (config.provider === 'custom-agent') {
      if (!config.customAgentUrl.trim()) {
        throw new Error(locale === 'zh' ? '请先配置自定义 Agent Webhook URL' : 'Please set your Custom Agent Webhook URL.');
      }
      let extraHeaders: Record<string, string> = {};
      if (config.customAgentHeaders.trim()) {
        try {
          extraHeaders = JSON.parse(config.customAgentHeaders);
        } catch {
          // ignore malformed custom headers
        }
      }
      const res = await fetch(config.customAgentUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...extraHeaders },
        body: JSON.stringify({
          protocol: 'fashion-talk/v1',
          utterance,
          locale,
          previousDna: prevDna,
        }),
      });
      if (!res.ok) {
        throw new Error(`Agent Webhook HTTP ${res.status}`);
      }
      const agentJson = await res.json();
      if (typeof agentJson.generatedImageUrl === 'string') {
        customImg = agentJson.generatedImageUrl;
      }
      rawJsonText = JSON.stringify(agentJson);
    }

    const parsed = extractJsonObject(rawJsonText);
    if (!parsed) {
      throw new Error('Model did not return valid JSON');
    }

    const mergedDna = mergeSafeDna(parsed.dna as Partial<GarmentDNA> | undefined, localBaseline.dna, utterance);

    return {
      title: typeof parsed.title === 'string' && parsed.title ? parsed.title : localBaseline.title,
      titleEn: typeof parsed.titleEn === 'string' && parsed.titleEn ? parsed.titleEn : localBaseline.titleEn,
      dna: mergedDna,
      directorReply:
        typeof parsed.directorReply === 'string' && parsed.directorReply
          ? parsed.directorReply
          : localBaseline.directorReply,
      diffSummary:
        Array.isArray(parsed.diffSummary) && parsed.diffSummary.length > 0
          ? parsed.diffSummary.map(String).slice(0, 4)
          : localBaseline.diffSummary,
      engineUsed: config.provider,
      generatedImageUrl: customImg,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ...localBaseline,
      engineUsed: 'local',
      fallbackNotice:
        locale === 'zh'
          ? `BYOK 直连遇到问题（${msg}），已自动无缝降级到本地零 Key 引擎完成本次设计。`
          : `BYOK call failed (${msg}). Seamlessly fell back to the zero-key local engine.`,
    };
  }
}

export async function generateByokEditorialImage(
  prompt: string,
  config: BYOKConfig,
  locale: Locale,
): Promise<string> {
  if (config.provider === 'local') {
    throw new Error(
      locale === 'zh'
        ? '当前为零 Key 模式，请先在「自带 Agent」填入 Gemini / OpenAI / 硅基流动 Key，或直接上传外部 AI 成图。'
        : 'Currently in Zero-Key mode. Add a Gemini, OpenAI, or SiliconFlow key in BYO Agent, or upload an external render.',
    );
  }

  if (config.provider === 'gemini') {
    if (!config.apiKey.trim()) throw new Error('Missing Gemini API key');
    const model = config.imageModel.trim() || 'imagen-3.0-generate-002';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:predict?key=${encodeURIComponent(config.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { sampleCount: 1, aspectRatio: '3:4' },
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Gemini Image HTTP ${res.status}: ${txt.slice(0, 140)}`);
    }
    const data = await res.json();
    const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
    if (!b64) throw new Error('No image bytes returned from Gemini');
    return `data:image/png;base64,${b64}`;
  }

  if (config.provider === 'openai-compatible') {
    const base = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = config.imageModel.trim();
    if (!model) {
      throw new Error(
        locale === 'zh'
          ? '请先在配置中填写生图模型名称（如 dall-e-3 或 black-forest-labs/FLUX.1-schnell）'
          : 'Please specify an image model name in your BYOK config.',
      );
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

    const res = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        prompt,
        size: '1024x1024',
        n: 1,
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Image API HTTP ${res.status}: ${txt.slice(0, 140)}`);
    }
    const data = await res.json();
    const first = data?.data?.[0] ?? data?.images?.[0];
    if (first?.b64_json) return `data:image/png;base64,${first.b64_json}`;
    if (first?.url) return first.url;
    throw new Error('No image URL or base64 returned');
  }

  throw new Error(
    locale === 'zh'
      ? '自定义 Agent 请在 Webhook 响应中返回 generatedImageUrl，或手动上传外部成图。'
      : 'Return generatedImageUrl from your custom agent webhook, or upload an image manually.',
  );
}

export async function testByokConnection(
  config: BYOKConfig,
  locale: Locale,
): Promise<{ ok: boolean; message: string }> {
  if (config.provider === 'local') {
    return {
      ok: true,
      message:
        locale === 'zh'
          ? '内置零 Key 时尚引擎运行正常，随时可离线语音创作！'
          : 'Zero-Key local fashion engine is ready and healthy!',
    };
  }
  const result = await runFashionDirector(
    locale === 'zh' ? '极简黑色羊毛大衣' : 'Minimal black wool coat',
    null,
    config,
    locale,
  );
  if (result.fallbackNotice) {
    return { ok: false, message: result.fallbackNotice };
  }
  return {
    ok: true,
    message:
      locale === 'zh'
        ? `连接成功！你的 ${config.provider} 引擎已返回设计提案「${result.title}」。`
        : `Connected! Your ${config.provider} engine returned "${result.titleEn}".`,
  };
}
