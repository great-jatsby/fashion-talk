import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  FileCode2,
  GitFork,
  KeyRound,
  Layers,
  Loader2,
  Play,
  Ruler,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { AuthSessionState, FashionDesign, Locale } from '../types/fashion';

interface ProtocolHubViewProps {
  feedLooks: FashionDesign[];
  authSession: AuthSessionState | null;
  locale: Locale;
  onOpenAiImportModal: () => void;
  onOpenAgentDrawer: () => void;
  onOpenAuthModal: () => void;
  onInspectLook: (design: FashionDesign) => void;
}

type PlaygroundToolId =
  | 'fashiontalk_discover_studios'
  | 'fashiontalk_critique_and_iterate'
  | 'fashiontalk_get_cutsheet'
  | 'fashiontalk_match_sampleroom'
  | 'fashiontalk_microbatch_drops'
  | 'fashiontalk_check_fit'
  | 'fashiontalk_community_feedback'
  | 'fashiontalk_search_garments';

type ClientGuideTab = 'claude' | 'cursor' | 'chatgpt' | 'curl';

/**
 * V12 Direction B Flagship View — "The GitHub of Fashion & Open Garment DNA Protocol":
 * Warm alabaster editorial minimalism (Stripe Docs × Linear × Cosmos.so) featuring
 * a LIVE executable MCP JSON-RPC 2.0 Playground, 1-click Claude/Cursor/ChatGPT connectors,
 * raw Garment DNA JSON & /llms.txt discovery, and instant "Paste from AI" materializer.
 */
export const ProtocolHubView: React.FC<ProtocolHubViewProps> = ({
  feedLooks,
  authSession,
  locale,
  onOpenAiImportModal,
  onOpenAgentDrawer,
  onOpenAuthModal,
  onInspectLook,
}) => {
  const [selectedTool, setSelectedTool] = useState<PlaygroundToolId>('fashiontalk_get_cutsheet');
  const [selectedSlug, setSelectedSlug] = useState(
    feedLooks[0]?.slug || 'ft-001-rain-night-trench',
  );
  const [testHeightCm, setTestHeightCm] = useState(162);
  const [searchTexture, setSearchTexture] = useState('silk');
  const [running, setRunning] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [liveResult, setLiveResult] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [clientTab, setClientTab] = useState<ClientGuideTab>('claude');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const liveOrigin =
    typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
  const liveMcpEndpoint =
    isLocalHost && ENV_CONFIG.convexSiteUrl
      ? `${ENV_CONFIG.convexSiteUrl.replace(/\/+$/, '')}/api/mcp`
      : `${liveOrigin}/api/mcp`;
  const publicOrigin = isLocalHost ? ENV_CONFIG.siteUrl : liveOrigin;
  const activeSlug = selectedSlug || feedLooks[0]?.slug || 'ft-001-rain-night-trench';
  const rawDnaUrl = `${publicOrigin}/look/${activeSlug}/dna.json`;

  const requestPayload = useMemo(() => {
    const args: Record<string, unknown> =
      selectedTool === 'fashiontalk_discover_studios'
        ? { onlyOpenForCommissions: true, limit: 6 }
        : selectedTool === 'fashiontalk_critique_and_iterate'
          ? { slug: activeSlug, heightCm: testHeightCm }
          : selectedTool === 'fashiontalk_match_sampleroom'
            ? { slug: activeSlug, targetMoq: 10, region: 'all' }
            : selectedTool === 'fashiontalk_microbatch_drops'
              ? { slug: activeSlug, action: 'inspect', heightCm: testHeightCm, build: 'petite' }
              : selectedTool === 'fashiontalk_community_feedback'
            ? { slug: activeSlug, action: 'read' }
            : selectedTool === 'fashiontalk_search_garments'
              ? { texture: searchTexture, heightCm: testHeightCm }
              : selectedTool === 'fashiontalk_check_fit'
                ? { slug: activeSlug, heightCm: testHeightCm, build: 'balanced', fitPref: 'relaxed' }
                : { slug: activeSlug };

    return {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: selectedTool,
        arguments: args,
      },
    };
  }, [selectedTool, activeSlug, testHeightCm, searchTexture]);

  const handleRunLiveTool = async () => {
    if (running) return;
    setRunning(true);
    setLiveError(null);
    const t0 = performance.now();
    try {
      const res = await fetch(liveMcpEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
      });
      const elapsed = Math.round(performance.now() - t0);
      setLatencyMs(elapsed);
      const data = (await res.json()) as {
        result?: { content?: Array<{ text?: string }>; isError?: boolean };
        error?: { message?: string };
      };
      if (data.error) {
        setLiveError(data.error.message || 'RPC error');
        setLiveResult(JSON.stringify(data, null, 2));
      } else {
        const text = data.result?.content?.[0]?.text;
        setLiveResult(text || JSON.stringify(data, null, 2));
      }
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setRunning(false);
    }
  };

  const copySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const claudeSnippet = JSON.stringify(
    {
      mcpServers: {
        'fashion-talk': {
          url: `${publicOrigin}/api/mcp`,
          headers: {
            Authorization: 'Bearer <OPTIONAL_FT_LIVE_KEY_FOR_PUBLISH>',
          },
        },
      },
    },
    null,
    2,
  );

  const cursorSnippet = JSON.stringify(
    {
      mcpServers: {
        'fashion-talk': {
          type: 'http',
          url: `${publicOrigin}/api/mcp`,
        },
      },
    },
    null,
    2,
  );

  const chatgptPrompt = [
    `Connect to Fashion Talk's Open Garment DNA protocol (${publicOrigin}/llms.txt).`,
    `1. Read live specs from ${rawDnaUrl} or call POST ${publicOrigin}/api/mcp with {"jsonrpc":"2.0","id":1,"method":"tools/list"}.`,
    `2. Help me design or fork a garment and output a valid fashion-talk/garment-dna/v2 JSON block so I can materialize its Flat Sketch, XS-XL Cut-Sheet, BOM, and Fit Physics in 1 click.`,
  ].join('\n');

  const curlSnippet = `curl -s ${publicOrigin}/api/mcp \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(requestPayload)}'`;

  const activeClientSnippet =
    clientTab === 'claude'
      ? claudeSnippet
      : clientTab === 'cursor'
        ? cursorSnippet
        : clientTab === 'chatgpt'
          ? chatgptPrompt
          : curlSnippet;

  const toolCards: Array<{
    id: PlaygroundToolId;
    badge: string;
    title: string;
    desc: string;
  }> = [
    {
      id: 'fashiontalk_discover_studios',
      badge: 'STUDIO PROMO',
      title: 'fashiontalk_discover_studios',
      desc: pick(locale, {
        en: 'Promote & discover independent studios by craft, city & commissions',
        es: 'Descubrir y promocionar estudios independientes en agentes IA',
        zh: '让外部 AI Agent 按工艺/城市精准推荐入驻工作室名片与代表作',
      }),
    },
    {
      id: 'fashiontalk_critique_and_iterate',
      badge: 'AI CRITIQUE',
      title: 'fashiontalk_critique_and_iterate',
      desc: pick(locale, {
        en: 'Design Director critique, 3 iterations & Midjourney/ChatGPT prompts',
        es: 'Crítica de diseño, 3 iteraciones y prompts de imagen listos',
        zh: '输出克重/比例诊断、3 个改款方向与多模型生图提示词',
      }),
    },
    {
      id: 'fashiontalk_get_cutsheet',
      badge: 'PRODUCTION',
      title: 'fashiontalk_get_cutsheet',
      desc: pick(locale, {
        en: 'XS–XL graded measurements, 145cm bolt yardage & BOM',
        es: 'Medidas XS–XL, metraje de tela y lista BOM',
        zh: '实时生成 XS–XL 推码尺寸表、145cm 门幅单耗与 BOM',
      }),
    },
    {
      id: 'fashiontalk_match_sampleroom',
      badge: 'LOW-MOQ RFQ',
      title: 'fashiontalk_match_sampleroom',
      desc: pick(locale, {
        en: 'Match low-MOQ (1–30 pcs) patternmakers & sample rooms + ready RFQ',
        es: 'Conectar con talleres de patronaje de bajo mínimo (1–30 pzs)',
        zh: '按面料克重匹配全球 1–30 件小单快反样衣房并输出打版询价单',
      }),
    },
    {
      id: 'fashiontalk_microbatch_drops',
      badge: 'GROUP-BESPOKE',
      title: 'fashiontalk_microbatch_drops',
      desc: pick(locale, {
        en: 'Inspect or reserve Petite/Tall pre-cut slots in 12–15 pc shared bolt runs',
        es: 'Inspeccionar o reservar plazas Petite/Tall en micro-lotes sin stock',
        zh: '查询或锁定 12–15 件同身形零库存小单共创名额（开剪前预锁衣长）',
      }),
    },
    {
      id: 'fashiontalk_check_fit',
      badge: 'FIT PHYSICS',
      title: 'fashiontalk_check_fit',
      desc: pick(locale, {
        en: 'Deterministic hem drop, size & return-risk on any height',
        es: 'Caída exacta del largo y talla por altura',
        zh: '按真实身高计算衣摆落点、推荐尺码与退货风险',
      }),
    },
    {
      id: 'fashiontalk_community_feedback',
      badge: 'COMMUNITY',
      title: 'fashiontalk_community_feedback',
      desc: pick(locale, {
        en: 'Read & post community design feedback and remix lineage',
        es: 'Leer y enviar opiniones de la comunidad sobre cada prenda',
        zh: '读取与回流社区真实改款意见、版型讨论与二创脉络',
      }),
    },
    {
      id: 'fashiontalk_search_garments',
      badge: 'OPEN REPO',
      title: 'fashiontalk_search_garments',
      desc: pick(locale, {
        en: 'Filter open garments by fabric texture, GSM & height',
        es: 'Buscar prendas abiertas por tejido, GSM y altura',
        zh: '按面料肌理、克重与身高适配度检索开源服装库',
      }),
    },
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-10 pt-8 pb-28 space-y-14 animate-page-enter">
      {/* 1. EDITORIAL PROTOCOL HERO — "THE GITHUB OF FASHION" */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full ft-btn-primary font-mono-tech text-[10px] tracking-[0.16em] uppercase">
              OPEN GARMENT DNA v2 · MCP 2025-03-26
            </span>
            <span className="px-3 py-1 rounded-full ft-wash text-[var(--signal-sage)] text-[11px] font-medium">
              {pick(locale, {
                en: '12 Live MCP Tools · /.well-known/mcp.json · $0 Platform Token Burn',
                es: '12 Herramientas MCP · /.well-known/mcp.json · $0 Coste de Tokens',
                zh: '12 个实时 MCP 工具 · 标准自动发现清单 · 零平台算力成本',
              })}
            </span>
          </div>

          <h1
            className="font-editorial font-medium leading-[1.03] tracking-[-0.025em]"
            style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)' }}
          >
            {pick(locale, {
              en: 'Make your own AI truly understand haute couture.',
              es: 'Haz que tu propia IA entienda la alta costura.',
              zh: '让你的个人 AI 真正读懂服装剪裁、打版与身形。',
            })}
          </h1>

          <p className="text-[14px] ft-secondary leading-[1.7] max-w-[60ch]">
            {pick(locale, {
              en: 'Pinterest, TikTok, and Xiaohongshu trap fashion inside flat pixels that your AI cannot read. Fashion Talk is the open GitHub for fashion — every garment is a forkable Garment DNA repository with live flat sketches, XS–XL cut-sheets, and fit physics readable by Claude, ChatGPT, and Cursor.',
              es: 'Pinterest y TikTok atrapan la moda en píxeles planos. Fashion Talk convierte cada prenda en un repositorio abierto legible por Claude, ChatGPT y Cursor.',
              zh: '小红书、TikTok 和 Pinterest 里只有 AI 读不懂的“死图片”。Fashion Talk 是时尚界的开放协议层与 GitHub——每一件衣服都是可被 Claude、ChatGPT、Cursor 直接读取、Fork、推码打版和试穿校验的开源 Garment DNA。',
            })}
          </p>
        </div>

        {/* Right: Zero-Friction Action Card (Materialize from AI + Studio Key + /llms.txt) */}
        <div className="lg:col-span-5 rounded-3xl ft-card p-6 space-y-4">
          <div className="space-y-1">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              {pick(locale, {
                en: 'ZERO SETUP · TRY IN 3 SECONDS',
                es: 'SIN CONFIGURACIÓN · PRUEBA EN 3 SEGUNDOS',
                zh: '无需配置 · 3 秒体验 AI → 实体打版物化',
              })}
            </p>
            <p className="font-editorial text-2xl">
              {pick(locale, {
                en: 'Already designing in ChatGPT or Claude?',
                es: '¿Ya diseñas en ChatGPT o Claude?',
                zh: '把你在 ChatGPT / Claude 聊出的衣服直接变成打版图',
              })}
            </p>
            <p className="text-xs ft-secondary leading-relaxed">
              {pick(locale, {
                en: 'Paste any AI outfit reply or Garment DNA JSON to materialize live flat sketches, XS–XL specs, and a shareable Atelier link.',
                es: 'Pega cualquier respuesta de IA o JSON para generar planos técnicos y medidas.',
                zh: '直接粘贴对话文本或 JSON，零成本秒出前/后片平面款式图、推码表与可分享页面。',
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAiImportModal}
              className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Paste from Claude / ChatGPT',
                  es: 'Pegar desde Claude / ChatGPT',
                  zh: '粘贴 AI 方案一键物化',
                })}
              </span>
            </button>

            <button
              type="button"
              onClick={authSession ? onOpenAgentDrawer : onOpenAuthModal}
              className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>
                {authSession
                  ? pick(locale, { en: 'My Studio Key', es: 'Mi Clave MCP', zh: '我的工作室密钥' })
                  : pick(locale, { en: 'Get Studio Write Key', es: 'Obtener Clave', zh: '获取发布密钥' })}
              </span>
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--whisper-line)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono-tech ft-muted">
            <a
              href={`${publicOrigin}/llms.txt`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
            >
              <span>/llms.txt</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
            <a
              href={`${publicOrigin}/.well-known/mcp.json`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
            >
              <span>/.well-known/mcp.json</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
            <a
              href={rawDnaUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
            >
              <span>/look/{activeSlug.slice(0, 14)}…/dna.json</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
        </div>
      </section>

      {/* 2. LIVE EXECUTABLE MCP PLAYGROUND (RUNS REAL JSON-RPC 2.0 AGAINST /api/mcp!) */}
      <section className="rounded-3xl ft-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[var(--signal-vermilion)]">
              LIVE EXECUTABLE MCP SANDBOX
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium">
              {pick(locale, {
                en: 'Test the live Open Fashion MCP Server right here.',
                es: 'Prueba el servidor MCP de moda en vivo aquí mismo.',
                zh: '直接在线实测开放时尚 MCP 协议（真实调用后端）。',
              })}
            </h2>
          </div>

          <span className="px-3 py-1.5 rounded-full ft-wash font-mono-tech text-[11px] ft-secondary">
            POST {publicOrigin}/api/mcp
          </span>
        </div>

        {/* 6 Interactive Public Tools in Balanced 3x2 Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {toolCards.map((tc) => {
            const active = selectedTool === tc.id;
            return (
              <button
                key={tc.id}
                type="button"
                onClick={() => setSelectedTool(tc.id)}
                className={`text-left p-4 rounded-2xl cursor-pointer space-y-1.5 ${
                  active ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                <span className="font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
                  {tc.badge}
                </span>
                <p className="font-mono-tech text-xs font-medium truncate">{tc.title}</p>
                <p className="text-[11.5px] leading-snug ft-secondary">
                  {tc.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Parameter Controls + Run Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl ft-wash">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {(selectedTool === 'fashiontalk_get_cutsheet' ||
              selectedTool === 'fashiontalk_check_fit' ||
              selectedTool === 'fashiontalk_critique_and_iterate' ||
              selectedTool === 'fashiontalk_community_feedback') && (
              <label className="inline-flex items-center gap-2 ft-secondary">
                <span className="font-mono-tech text-[10.5px] uppercase">slug</span>
                <select
                  value={activeSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="rounded-full ft-card px-3 py-1.5 font-mono-tech text-[11px] focus:outline-none"
                >
                  {feedLooks
                    .filter((l) => Boolean(l.slug))
                    .map((l) => (
                      <option key={l.id} value={l.slug}>
                        {l.issueCode} · {l.slug}
                      </option>
                    ))}
                </select>
              </label>
            )}

            {(selectedTool === 'fashiontalk_check_fit' ||
              selectedTool === 'fashiontalk_critique_and_iterate' ||
              selectedTool === 'fashiontalk_search_garments') && (
              <label className="inline-flex items-center gap-2 ft-secondary">
                <span className="font-mono-tech text-[10.5px] uppercase">heightCm</span>
                <input
                  type="number"
                  min={148}
                  max={200}
                  value={testHeightCm}
                  onChange={(e) => setTestHeightCm(Number(e.target.value) || 162)}
                  className="w-20 rounded-full ft-card px-3 py-1.5 font-mono-tech text-[11px] focus:outline-none"
                />
              </label>
            )}

            {selectedTool === 'fashiontalk_search_garments' && (
              <label className="inline-flex items-center gap-2 ft-secondary">
                <span className="font-mono-tech text-[10.5px] uppercase">texture</span>
                <select
                  value={searchTexture}
                  onChange={(e) => setSearchTexture(e.target.value)}
                  className="rounded-full ft-card px-3 py-1.5 font-mono-tech text-[11px] focus:outline-none"
                >
                  {['silk', 'wool', 'linen', 'organza', 'denim', 'leather', 'knit', 'techwear'].map(
                    (tex) => (
                      <option key={tex} value={tex}>
                        {tex}
                      </option>
                    ),
                  )}
                </select>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleRunLiveTool()}
            disabled={running}
            className="px-5 py-2.5 rounded-full ft-btn-primary disabled:opacity-50 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>
              {running
                ? pick(locale, { en: 'Calling MCP…', es: 'Ejecutando…', zh: '实时调用中…' })
                : pick(locale, { en: 'Run Live MCP Call', es: 'Ejecutar MCP en Vivo', zh: '立即执行实时 MCP 调用' })}
            </span>
          </button>
        </div>

        {/* Request / Live Response Split */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#141312] text-[#F6F2E9] ring-1 ring-white/10 p-5 space-y-2.5 overflow-hidden">
            <div className="flex items-center justify-between text-[10px] font-mono-tech uppercase tracking-wider text-white/60">
              <span>JSON-RPC 2.0 REQUEST</span>
              <button
                type="button"
                onClick={() => void copySnippet('req', JSON.stringify(requestPayload, null, 2))}
                className="inline-flex items-center gap-1 text-white/80 hover:text-white cursor-pointer"
              >
                {copiedKey === 'req' ? <Check className="w-3 h-3 text-[#7BD3A4]" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </button>
            </div>
            <pre className="font-mono-tech text-[11.5px] leading-relaxed text-[#E6E0D4] overflow-x-auto max-h-[300px]">
              {JSON.stringify(requestPayload, null, 2)}
            </pre>
          </div>

          <div className="rounded-2xl ft-wash p-5 space-y-2.5 overflow-hidden">
            <div className="flex items-center justify-between text-[10px] font-mono-tech uppercase tracking-wider ft-muted">
              <span>
                LIVE RESPONSE{' '}
                {latencyMs !== null && (
                  <span className="text-[var(--signal-sage)] ml-1.5">· 200 OK · {latencyMs} ms</span>
                )}
              </span>
              {liveResult && (
                <button
                  type="button"
                  onClick={() => void copySnippet('res', liveResult)}
                  className="inline-flex items-center gap-1 ft-secondary hover:text-[var(--ink)] cursor-pointer"
                >
                  {copiedKey === 'res' ? <Check className="w-3 h-3 text-[var(--signal-sage)]" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </button>
              )}
            </div>
            {liveError ? (
              <p className="text-xs text-[var(--signal-vermilion)] font-mono-tech">{liveError}</p>
            ) : liveResult ? (
              <pre className="font-mono-tech text-[11px] leading-relaxed overflow-auto max-h-[300px] whitespace-pre-wrap break-words">
                {liveResult}
              </pre>
            ) : (
              <div className="h-[180px] flex flex-col items-center justify-center text-center gap-2 ft-muted">
                <Terminal className="w-6 h-6 opacity-50" />
                <p className="text-xs max-w-xs">
                  {pick(locale, {
                    en: 'Click "Run Live MCP Call" to query our live Convex repository in real time.',
                    es: 'Haz clic en "Ejecutar MCP en Vivo" para consultar el repositorio real.',
                    zh: '点击上方“立即执行实时 MCP 调用”，实时查看开源服装库返回的结构化剪裁与推码数据。',
                  })}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. CONNECT YOUR OWN AI ECOSYSTEM (Claude / Cursor / ChatGPT / curl) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] ft-muted">
            BRING YOUR OWN AGENT · $0 MARKUP
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-tight">
            {pick(locale, {
              en: 'Connect in 10 seconds from any AI client.',
              es: 'Conecta en 10 segundos desde cualquier cliente IA.',
              zh: '10 秒接入你自己的任意 AI 客户端。',
            })}
          </h2>
          <p className="text-xs sm:text-[13.5px] ft-secondary leading-relaxed">
            {pick(locale, {
              en: 'Read tools (studio discovery, design critique, fit physics, XS–XL cut-sheets) are 100% open with zero auth. Generate a personal Studio Key anytime to let your agent publish and fork directly to your @handle.fashiontalk.app repository.',
              es: 'Las herramientas de lectura son 100% abiertas. Genera una clave personal para publicar desde tu agente.',
              zh: '工作室发现、设计评审、试穿物理与推码工艺单接口完全免密开放；如需让你的 AI 直接向 @你的工作室.fashiontalk.app 发布或 Fork 改款，随时可免费生成专属 Studio Key。',
            })}
          </p>

          <div className="space-y-2.5 pt-2">
            {[
              {
                icon: GitFork,
                title: pick(locale, { en: 'Forkable Garment Lineage', es: 'Linaje Forkeable', zh: '像 GitHub 一样 Fork 与溯源' }),
                text: pick(locale, {
                  en: 'Every remix preserves origin credits and structural diffs (v1 → v2).',
                  es: 'Cada versión conserva créditos y diferencias estructurales.',
                  zh: '每次改款自动保留原作者署名与结构级 Diff 对比。',
                }),
              },
              {
                icon: Ruler,
                title: pick(locale, { en: 'Computable Pattern & Fit Physics', es: 'Patronaje y Física', zh: '可计算的版型与真实身形物理' }),
                text: pick(locale, {
                  en: 'Real GSM drape, XS–XL specs, and height hem drop — never flat pixels.',
                  es: 'GSM real, tabla XS–XL y caída exacta por altura.',
                  zh: '拒绝“卖家秀滤镜”，输出真实克重、XS–XL 推码和身高落点。',
                }),
              },
              {
                icon: Layers,
                title: pick(locale, { en: 'Open CC-BY-4.0 Raw JSON', es: 'JSON Abierto CC-BY-4.0', zh: '开放 CC-BY-4.0 原始 DNA 协议' }),
                text: pick(locale, {
                  en: 'Append /dna.json to any look URL so any model reads it natively.',
                  es: 'Añade /dna.json a cualquier prenda para lectura directa por IA.',
                  zh: '任意单品链接后加 /dna.json 即可让任何大模型原生读取。',
                }),
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="flex items-start gap-3 p-3.5 rounded-2xl ft-card">
                  <span className="w-8 h-8 rounded-full ft-wash flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[var(--signal-vermilion)]" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium">{item.title}</p>
                    <p className="text-[11.5px] ft-secondary">{item.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Tabbed Copyable Client Snippets + Open Garment Repo Browser */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl ft-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-full ft-wash text-xs">
                {(
                  [
                    { id: 'claude', label: 'Claude Desktop' },
                    { id: 'cursor', label: 'Cursor / Windsurf' },
                    { id: 'chatgpt', label: 'ChatGPT / Prompt' },
                    { id: 'curl', label: 'HTTP / curl' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setClientTab(t.id)}
                    className={`px-3 py-1 rounded-full cursor-pointer ${
                      clientTab === t.id ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void copySnippet('client', activeClientSnippet)}
                className="px-3.5 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'client' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'client' ? 'Copied!' : 'Copy Snippet'}</span>
              </button>
            </div>

            <pre className="rounded-2xl bg-[#141312] text-[#EAE4D7] ring-1 ring-white/10 p-4 font-mono-tech text-[11.5px] leading-relaxed overflow-x-auto">
              {activeClientSnippet}
            </pre>
          </div>

          {/* Open Garment DNA Quick Links */}
          <div className="rounded-3xl ft-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[var(--signal-vermilion)]" />
                <h3 className="font-editorial text-2xl font-medium">
                  {pick(locale, {
                    en: 'Open Garment Repositories (Raw DNA)',
                    es: 'Repositorios Abiertos de Prendas',
                    zh: '开放服装仓库（点击查看或拉取原始 DNA）',
                  })}
                </h3>
              </div>
              <span className="font-mono-tech text-[10px] ft-muted">CC-BY-4.0</span>
            </div>

            <div className="divide-y divide-[var(--whisper-line)]">
              {feedLooks.slice(0, 5).map((look) => (
                <div
                  key={look.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onInspectLook(look)}
                    className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 ring-1 ring-current/20"
                      style={{ backgroundColor: look.dna.palette[0]?.hex || '#1F3A3D' }}
                    />
                    <span className="font-mono-tech text-[11px] ft-muted shrink-0">
                      {look.authorHandle}/{look.issueCode}
                    </span>
                    <span className="font-medium group-hover:text-[var(--signal-vermilion)] transition-colors truncate">
                      {locale === 'zh' ? look.title : look.titleEn}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-full ft-wash font-mono-tech text-[10px] ft-secondary">
                      {look.dna.fabrics[0]?.weightGsm ?? 220} gsm
                    </span>
                    {look.slug && (
                      <a
                        href={`${publicOrigin}/look/${look.slug}/dna.json`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-full ft-pill font-mono-tech text-[10px] inline-flex items-center gap-1"
                      >
                        <Code2 className="w-3 h-3" />
                        <span>dna.json</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHY OPEN GARMENT DNA BEATS STATIC PIXEL FEEDS */}
      <section className="rounded-3xl ft-wash p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-[0.18em] ft-muted">
          <Sparkles className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
          <span>
            {pick(locale, {
              en: 'THE DIRECTION B ARCHITECTURE · OPEN PUBLIC GOOD',
              es: 'ARQUITECTURA ABIERTA DE BIEN PÚBLICO',
              zh: '核心壁垒：为什么 Fashion Talk 不是另一个 Pinterest 或小红书',
            })}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              num: '01',
              title: pick(locale, {
                en: 'Computable DNA, Not Dead Pixels',
                es: 'ADN Computable, No Píxeles Muertos',
                zh: '可计算的服装基因，而非死图片',
              }),
              body: pick(locale, {
                en: 'Social feeds stop at compressed JPEGs. Every piece here carries live collar geometry, GSM physics, front/back flat vectors, and XS–XL graded measurements.',
                es: 'Cada prenda aquí lleva geometría real, gramaje, planos y tabla XS–XL.',
                zh: '传统穿搭平台只有静态图和滤镜。这里的每件作品都自带结构化领型、克重物理、前/后片打版图与全码数推码表。',
              }),
            },
            {
              num: '02',
              title: pick(locale, {
                en: 'Agent-Native Open Ecosystem',
                es: 'Ecosistema Abierto para Agentes',
                zh: '为个人 AI Agent 而生的开放生态',
              }),
              body: pick(locale, {
                en: 'Your Claude, ChatGPT, or Cursor cannot read closed TikTok/Xiaohongshu silos. Here, /.well-known/mcp.json, /llms.txt, /dna.json, and 10 live MCP tools let your own AI discover studios, critique designs, and publish at $0 platform burn.',
                es: '/.well-known/mcp.json, /llms.txt, /dna.json y 10 herramientas MCP permiten a tu propia IA descubrir estudios, evaluar y publicar.',
                zh: '通过 /.well-known/mcp.json、/llms.txt、/dna.json 与 10 个实时 MCP 工具，你的个人 AI 可直接推荐工作室、评审设计、试穿校验并发布改款，零平台算力加价。',
              }),
            },
            {
              num: '03',
              title: pick(locale, {
                en: 'Forkable Couture & Indie Sovereignty',
                es: 'Alta Costura Forkeable',
                zh: '开源协作链与独立设计师主权',
              }),
              body: pick(locale, {
                en: 'Like GitHub for code, every remix credits its origin designer, tracks structural diffs, and links straight to the studio’s own @handle.fashiontalk.app calling card.',
                es: 'Como GitHub para código: cada versión acredita al autor original y enlaza a su estudio.',
                zh: '就像开源代码社区一样，每一次口述改款都保留原作者溯源与结构 Diff，并将流量直接导回独立设计师自己的子域名名片。',
              }),
            },
          ].map((card) => (
            <div key={card.num} className="rounded-2xl ft-card p-6 space-y-2.5">
              <span className="font-mono-tech text-[10.5px] text-[var(--signal-vermilion)]">{card.num}</span>
              <h3 className="font-editorial text-2xl font-medium">{card.title}</h3>
              <p className="text-xs ft-secondary leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
