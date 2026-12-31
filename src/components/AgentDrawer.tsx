import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import { ENV_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { PROVIDER_PRESETS, testByokConnection } from '../engine/byokClient';
import { buildCursorOneClickMcpDeepLink } from '../engine/cardPreviewCodec';
import { createAgentTokenInConvex, revokeAgentTokenInConvex } from '../engine/convexBridge';
import { copyTextSafe } from '../engine/nativeShare';
import { AuthSessionState, BYOKConfig, Locale } from '../types/fashion';

interface AgentDrawerProps {
  open: boolean;
  config: BYOKConfig;
  locale: Locale;
  authSession: AuthSessionState | null;
  sessionToken: string | null;
  onSaveConfig: (next: BYOKConfig) => void;
  onOpenAuthModal: () => void;
  onRefreshSession: () => Promise<void>;
  onClose: () => void;
}

/**
 * V9 Soft Borderless "Connect Your Own AI" Sheet:
 * Warm frosted warm-paper drawer, zero harsh borders, 1-click Copy Studio Packet for
 * Claude / ChatGPT / Cursor, with technical MCP JSON quietly tucked inside Advanced.
 */
export const AgentDrawer: React.FC<AgentDrawerProps> = ({
  open,
  config,
  locale,
  authSession,
  sessionToken,
  onSaveConfig,
  onOpenAuthModal,
  onRefreshSession,
  onClose,
}) => {
  const [tab, setTab] = useState<'assistant' | 'byok'>('assistant');
  const [tokenLabel, setTokenLabel] = useState('My AI Assistant');
  const [creatingToken, setCreatingToken] = useState(false);
  const [freshRawToken, setFreshRawToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showDeveloperDetails, setShowDeveloperDetails] = useState(false);
  const [testingMcp, setTestingMcp] = useState(false);
  const [mcpTestOutput, setMcpTestOutput] = useState<{
    ok: boolean;
    tools: string[];
    endpoint: string;
    error?: string;
  } | null>(null);
  const [byokDraft, setByokDraft] = useState<BYOKConfig>(config);
  const [testingByok, setTestingByok] = useState(false);
  const [byokResult, setByokResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setByokDraft(config);
  }, [config]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const liveOrigin =
    typeof window !== 'undefined' ? window.location.origin : ENV_CONFIG.siteUrl;
  const liveMcpEndpoint =
    isLocalHost && ENV_CONFIG.convexSiteUrl
      ? `${ENV_CONFIG.convexSiteUrl.replace(/\/+$/, '')}/api/mcp`
      : `${liveOrigin}/api/mcp`;

  const displayToken = freshRawToken || '<PASTE_YOUR_STUDIO_KEY_HERE>';
  const studioHandle = authSession?.user.handle || 'your_studio';
  const studioCardUrl = `${liveOrigin}/@${studioHandle}`;

  const agentMagicPrompt = [
    `You are my fashion studio AI assistant. Please connect to my Fashion Talk studio so you can check garment fit proportions, browse indie collections, and publish or remix looks directly to my digital calling card.`,
    ``,
    `## My Fashion Talk Studio`,
    `- Studio Handle: @${studioHandle}`,
    `- Public Calling Card: ${studioCardUrl}`,
    `- Vanity Link: ${studioHandle}.fashiontalk.app`,
    ``,
    `## Connection Details (Open MCP · JSON-RPC 2.0 over Streamable HTTP)`,
    `- Endpoint: ${liveMcpEndpoint}`,
    `- Method: POST (Content-Type: application/json)`,
    freshRawToken
      ? `- Authorization Header: Bearer ${freshRawToken}`
      : authSession
        ? `- Authorization Header: Bearer <paste my ft_live_... Studio Key from Fashion Talk>`
        : `- Read tools (browse feed & check fit) work immediately without a key. For publishing to my studio, ask me for my ft_live_... Studio Key.`,
    ``,
    `## Available 12 Live Open MCP Tools`,
    `1. fashiontalk_check_fit — Evaluate exact garment fit, hem drop, fabric physics, and return risk for any height/build ($0 token cost).`,
    `2. fashiontalk_list_feed & fashiontalk_search_garments — Browse & filter indie silhouettes by category, GSM, and buyer heightCm.`,
    `3. fashiontalk_discover_studios — Recommend independent studios & cite their @handle calling card URL.`,
    `4. fashiontalk_critique_and_iterate — Design Director critique, 3 iteration blueprints & image prompts.`,
    `5. fashiontalk_get_cutsheet & fashiontalk_match_sampleroom — Graded XS–XL cut-sheets, 145cm yardage & verified 1–30 MOQ sample rooms.`,
    `6. fashiontalk_microbatch_drops & fashiontalk_community_feedback — Group-Bespoke co-runs & community design notes.`,
    `7. fashiontalk_get_atelier, fashiontalk_publish_look & fashiontalk_remix_look — Read & publish directly to my studio calling card.`,
    ``,
    `## First Step`,
    `If your environment supports MCP servers, configure "fashion-talk" with URL "${liveMcpEndpoint}" and Authorization "Bearer ${displayToken}". Otherwise, call POST ${liveMcpEndpoint} with {"jsonrpc":"2.0","id":1,"method":"tools/list"} and confirm we are connected!`,
  ].join('\n');

  const claudeConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        'fashion-talk': {
          url: liveMcpEndpoint,
          headers: {
            Authorization: `Bearer ${displayToken}`,
          },
        },
      },
    },
    null,
    2,
  );

  const cursorDeepLink = buildCursorOneClickMcpDeepLink(liveMcpEndpoint, freshRawToken);

  const handleDownloadClaudeConfig = () => {
    const blob = new Blob([claudeConfigSnippet], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'claude_desktop_config.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyText = async (id: string, text: string) => {
    if (await copyTextSafe(text)) {
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) {
      onOpenAuthModal();
      return;
    }
    setCreatingToken(true);
    try {
      const res = await createAgentTokenInConvex(
        sessionToken,
        tokenLabel.trim() || 'My AI Assistant',
      );
      if (res.ok && res.rawToken) {
        setFreshRawToken(res.rawToken);
        await onRefreshSession();
      }
    } finally {
      setCreatingToken(false);
    }
  };

  const handleRevokeToken = async (tokenId: string) => {
    if (!sessionToken) return;
    await revokeAgentTokenInConvex(sessionToken, tokenId);
    await onRefreshSession();
  };

  const handleTestMcpHandshake = async () => {
    setTestingMcp(true);
    setMcpTestOutput(null);
    try {
      const res = await fetch(liveMcpEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      });
      if (!res.ok) {
        setMcpTestOutput({
          ok: false,
          tools: [],
          endpoint: liveMcpEndpoint,
          error: `HTTP ${res.status}`,
        });
        return;
      }
      const data = (await res.json()) as {
        result?: { tools?: Array<{ name: string }> };
      };
      const names = (data.result?.tools ?? []).map((t) => t.name);
      setMcpTestOutput({
        ok: names.length > 0,
        tools: names,
        endpoint: liveMcpEndpoint,
      });
    } catch (err) {
      setMcpTestOutput({
        ok: false,
        tools: [],
        endpoint: liveMcpEndpoint,
        error: err instanceof Error ? err.message : 'Network error',
      });
    } finally {
      setTestingMcp(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[72] bg-[#141312]/30 backdrop-blur-[6px] flex justify-end items-end md:items-stretch"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Connect Your Own AI Assistant"
        onClick={(e) => e.stopPropagation()}
        className="atelier-sheet w-full md:max-w-[580px] max-h-[92dvh] md:max-h-full md:h-full rounded-t-3xl md:rounded-t-none md:rounded-l-3xl text-[#141312] flex flex-col overflow-hidden animate-sheet-up md:animate-drawer-right"
      >
        {/* Header */}
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[#B83324]" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#5C5850]">
              {pick(locale, {
                en: 'CONNECT YOUR OWN AI',
                es: 'CONECTA TU PROPIA IA',
                zh: '连接你的个人 AI 助手',
              })}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] text-[#141312] flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close Connect AI panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Soft Pill Switcher */}
        <div className="px-6 sm:px-8 pb-4 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#141312]/[0.05]">
            <button
              type="button"
              onClick={() => setTab('assistant')}
              className={`py-2 px-3 rounded-full text-xs transition-all cursor-pointer ${
                tab === 'assistant'
                  ? 'bg-white text-[#141312] font-medium shadow-sm'
                  : 'text-[#6E6960] hover:text-[#141312]'
              }`}
            >
              {pick(locale, {
                en: 'Claude · ChatGPT · Cursor',
                es: 'Claude · ChatGPT · Cursor',
                zh: '一键复制给我的 AI',
              })}
            </button>
            <button
              type="button"
              onClick={() => setTab('byok')}
              className={`py-2 px-3 rounded-full text-xs transition-all cursor-pointer ${
                tab === 'byok'
                  ? 'bg-white text-[#141312] font-medium shadow-sm'
                  : 'text-[#6E6960] hover:text-[#141312]'
              }`}
            >
              {pick(locale, {
                en: 'Direct API Key (Optional)',
                es: 'API Key Directa (Opcional)',
                zh: '浏览器直连 API Key（可选）',
              })}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-10">
          {tab === 'assistant' ? (
            <div className="space-y-5 animate-page-enter">
              <div className="p-6 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#B83324]">
                    {pick(locale, {
                      en: 'NO CODING REQUIRED · ZERO PLATFORM FEE',
                      es: 'SIN CÓDIGO · $0 COMISIÓN',
                      zh: '无需懂代码 · 平台零算力费',
                    })}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#2E5A44]/10 text-[#2E5A44] font-mono-tech text-[10px]">
                    $0 TOKEN FEE
                  </span>
                </div>

                <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#141312] leading-tight">
                  {pick(locale, {
                    en: 'Paste one message into your AI — and it connects to your studio.',
                    es: 'Pega un solo mensaje en tu IA y se conectará a tu estudio.',
                    zh: '复制一段话发给你的 AI，它就能自动连接你的时尚工作室。',
                  })}
                </h3>

                <p className="text-xs text-[#5C5850] leading-relaxed">
                  {pick(locale, {
                    en: 'No technical acronyms to memorize. Click below to copy a complete studio packet (your studio link, fit-check tools, and publishing guide) and paste it directly into Claude, ChatGPT, Cursor, or any assistant you already use.',
                    es: 'Sin términos técnicos. Haz clic abajo para copiar el paquete completo de tu estudio y pégalo en Claude, ChatGPT, Cursor o tu asistente.',
                    zh: '不需要懂技术术语。一键复制完整的工作室接入说明（包含你的名片链接、试穿物理工具和发片方式），直接粘贴发给你的 Claude / ChatGPT / Cursor 即可。',
                  })}
                </p>

                <button
                  type="button"
                  onClick={() => copyText('magicPrompt', agentMagicPrompt)}
                  className="w-full py-3.5 px-5 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedKey === 'magicPrompt' ? (
                    <Check className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>
                    {copiedKey === 'magicPrompt'
                      ? pick(locale, {
                          en: 'Copied! Paste into Claude, ChatGPT, or your AI Agent',
                          es: '¡Copiado! Pégalo en Claude, ChatGPT o tu IA',
                          zh: '已复制！直接粘贴发给你的 Claude / ChatGPT / AI 助手',
                        })
                      : pick(locale, {
                          en: 'Copy Full Connection Packet for Your AI',
                          es: 'Copiar Paquete Completo para tu IA',
                          zh: '一键复制给我的 AI 助手（自动完成连接）',
                        })}
                  </span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={cursorDeepLink}
                    className="py-2.5 px-4 rounded-full bg-[#F6F4EF] hover:bg-[#EAE5DC] text-[#141312] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#B83324]" />
                    <span>
                      {pick(locale, {
                        en: '1-Click Install in Cursor',
                        es: 'Instalar en Cursor (1 Clic)',
                        zh: '一键安装到 Cursor',
                      })}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
                  </a>

                  <button
                    type="button"
                    onClick={handleDownloadClaudeConfig}
                    className="py-2.5 px-4 rounded-full bg-[#F6F4EF] hover:bg-[#EAE5DC] text-[#141312] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#2E5A44]" />
                    <span>
                      {pick(locale, {
                        en: 'Download Claude Config',
                        es: 'Descargar Config Claude',
                        zh: '一键下载 Claude 配置文件',
                      })}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-[11px] text-[#5C5850]">
                  <div className="p-3.5 rounded-xl bg-[#F6F4EF]">
                    <p className="font-medium text-[#141312] mb-0.5">
                      {pick(locale, { en: '1. Check Fit', es: '1. Evaluar Ajuste', zh: '1. 自动算合身度' })}
                    </p>
                    <p>
                      {pick(locale, {
                        en: 'Ask your AI how any piece wears on a client’s height.',
                        es: 'Pregunta a tu IA cómo queda una prenda en cada altura.',
                        zh: '让 AI 评估任意款式在不同身高上的落点与风险。',
                      })}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F6F4EF]">
                    <p className="font-medium text-[#141312] mb-0.5">
                      {pick(locale, { en: '2. Publish Looks', es: '2. Publicar Looks', zh: '2. 直接发片到名片' })}
                    </p>
                    <p>
                      {pick(locale, {
                        en: 'Send new pieces straight to your calling card.',
                        es: 'Publica diseños directo en tu tarjeta digital.',
                        zh: '把你和 AI 共创的新款直接发布到专属主页。',
                      })}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F6F4EF]">
                    <p className="font-medium text-[#141312] mb-0.5">
                      {pick(locale, { en: '3. Voice Remix', es: '3. Versionar', zh: '3. 改款并署名' })}
                    </p>
                    <p>
                      {pick(locale, {
                        en: 'Adapt any piece while crediting its studio.',
                        es: 'Adapta cualquier prenda acreditando al estudio.',
                        zh: '基于秀场作品做二创改版，自动保留原作致敬。',
                      })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Studio Key Card */}
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#B83324]" />
                    <h4 className="text-sm font-semibold text-[#141312]">
                      {pick(locale, {
                        en: 'Personal Studio Key (For Publishing)',
                        es: 'Clave de Estudio (Para Publicar)',
                        zh: '个人工作室密钥（用于 AI 自动发片）',
                      })}
                    </h4>
                  </div>
                  <span className="font-mono-tech text-[10px] text-[#858076]">OPTIONAL</span>
                </div>

                {!authSession ? (
                  <div className="p-4 rounded-xl bg-[#F6F4EF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[#5C5850] leading-relaxed">
                      {pick(locale, {
                        en: 'Browsing & fit checks work without a key. Sign in with Email 2FA to mint a personal publishing key.',
                        es: 'Explorar funciona sin clave. Inicia sesión con correo 2FA para crear una clave personal.',
                        zh: '浏览与试穿评估无需密钥。邮箱验证码登录后即可生成个人发片密钥。',
                      })}
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAuthModal}
                      className="px-4 py-2 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{pick(locale, { en: 'Sign In', es: 'Entrar', zh: '邮箱登录' })}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleCreateToken} className="flex gap-2">
                      <input
                        type="text"
                        value={tokenLabel}
                        onChange={(e) => setTokenLabel(e.target.value)}
                        placeholder="e.g. My Claude, ChatGPT Studio"
                        className="flex-1 px-4 py-2 rounded-full bg-[#F6F4EF] focus:bg-[#EDEAE2] text-xs text-[#141312] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={creatingToken}
                        className="px-4 py-2 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                      >
                        {creatingToken ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>{pick(locale, { en: 'Create Key', es: 'Crear Clave', zh: '生成密钥' })}</span>
                      </button>
                    </form>

                    {freshRawToken && (
                      <div className="p-3.5 rounded-xl bg-[#2E5A44]/[0.07] space-y-2">
                        <p className="text-[11px] font-medium text-[#2E5A44] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          {pick(locale, {
                            en: 'Key minted and automatically included in the Copy Connection Packet button above!',
                            es: '¡Clave creada e incluida automáticamente en el botón Copiar Paquete!',
                            zh: '密钥已生成，并已自动填入上方「一键复制给我的 AI」内容中！',
                          })}
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 px-3 py-1.5 rounded-lg bg-white font-mono-tech text-[11px] text-[#141312] truncate">
                            {freshRawToken}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText('rawToken', freshRawToken)}
                            className="px-3 py-1.5 rounded-full bg-[#141312] text-white text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedKey === 'rawToken' ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedKey === 'rawToken' ? 'OK' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {authSession.agentTokens.length > 0 && (
                      <div className="space-y-2">
                        {authSession.agentTokens.map((tk) => (
                          <div
                            key={tk.id}
                            className="px-4 py-2.5 rounded-xl bg-[#F6F4EF] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#141312] truncate">{tk.label}</p>
                              <p className="font-mono-tech text-[10px] text-[#858076]">
                                {tk.tokenPrefix} · {new Date(tk.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleRevokeToken(tk.id)}
                              className="p-1.5 text-[#858076] hover:text-[#B83324] cursor-pointer"
                              aria-label="Revoke studio key"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Quiet Collapsible Developer Accordion */}
              <div className="rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDeveloperDetails((v) => !v)}
                  className="w-full px-5 py-4 flex items-center justify-between text-xs text-[#6E6960] hover:text-[#141312] cursor-pointer"
                >
                  <span className="font-mono-tech text-[10.5px] uppercase tracking-wider">
                    {pick(locale, {
                      en: 'Advanced: Manual MCP JSON Config & Connection Test',
                      es: 'Avanzado: Configuración JSON MCP y Prueba Técnica',
                      zh: '高级选项：手动 MCP JSON 配置与接口实测（开发者）',
                    })}
                  </span>
                  {showDeveloperDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showDeveloperDetails && (
                  <div className="px-5 pb-5 pt-1 space-y-4 animate-page-enter">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex-1 px-3.5 py-2 rounded-full bg-[#F6F4EF] font-mono-tech text-[11px] text-[#141312] truncate">
                        POST {liveMcpEndpoint}
                      </div>
                      <button
                        type="button"
                        onClick={handleTestMcpHandshake}
                        disabled={testingMcp}
                        className="px-4 py-2 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        {testingMcp ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        <span>
                          {pick(locale, {
                            en: 'Test Connection',
                            es: 'Probar Conexión',
                            zh: '实测接口',
                          })}
                        </span>
                      </button>
                    </div>

                    {mcpTestOutput && (
                      <div
                        className={`p-3.5 rounded-xl text-xs space-y-2 ${
                          mcpTestOutput.ok
                            ? 'bg-[#2E5A44]/[0.07] text-[#2E5A44]'
                            : 'bg-red-50 text-red-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-medium">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {mcpTestOutput.ok
                              ? pick(locale, {
                                  en: `Connected — ${mcpTestOutput.tools.length} tools ready:`,
                                  es: `Conectado — ${mcpTestOutput.tools.length} herramientas listas:`,
                                  zh: `连接正常 — 已发现 ${mcpTestOutput.tools.length} 个工具：`,
                                })
                              : `Connection failed: ${mcpTestOutput.error}`}
                          </span>
                        </div>
                        {mcpTestOutput.tools.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {mcpTestOutput.tools.map((name) => (
                              <span
                                key={name}
                                className="px-2.5 py-0.5 rounded-full bg-white font-mono-tech text-[10px] text-[#2E5A44]"
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-4 rounded-xl bg-[#141312] text-[#FAF9F6] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#B6B1A6]">
                          claude_desktop_config.json / .cursor/mcp.json
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText('mcpConfig', claudeConfigSnippet)}
                          className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'mcpConfig' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === 'mcpConfig'
                              ? pick(locale, { en: 'Copied', es: 'Copiado', zh: '已复制' })
                              : pick(locale, { en: 'Copy JSON', es: 'Copiar JSON', zh: '复制 JSON' })}
                          </span>
                        </button>
                      </div>
                      <pre className="font-mono-tech text-[11px] leading-relaxed text-[#E5E0D7] overflow-x-auto">
                        {claudeConfigSnippet}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 animate-page-enter">
              <div className="p-5 rounded-2xl bg-white shadow-[0_8px_28px_-16px_rgba(20,19,18,0.08)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#2E5A44]">
                    {pick(locale, {
                      en: 'LOCAL BROWSER KEY · ZERO SERVER STORAGE',
                      es: 'CLAVE EN TU NAVEGADOR · CERO SERVIDOR',
                      zh: '密钥仅存本地浏览器 · 零服务端留存',
                    })}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {PROVIDER_PRESETS.map((preset) => {
                    const selected =
                      byokDraft.provider === preset.provider &&
                      (preset.provider === 'local' ||
                        preset.provider === 'custom-agent' ||
                        preset.provider === 'gemini' ||
                        byokDraft.baseUrl === preset.baseUrl);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setByokDraft((prev) => ({
                            ...prev,
                            provider: preset.provider,
                            baseUrl: preset.baseUrl || prev.baseUrl,
                            chatModel: preset.chatModel,
                            imageModel: preset.imageModel,
                          }));
                          setByokResult(null);
                        }}
                        className={`p-3 rounded-xl text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#141312] text-white shadow-sm'
                            : 'bg-[#141312]/[0.04] hover:bg-[#141312]/[0.08] text-[#141312]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono-tech text-[9.5px] opacity-75">
                            {preset.badge}
                          </span>
                          {preset.keyUrl && (
                            <a
                              href={preset.keyUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="opacity-70 hover:opacity-100"
                            >
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <p className="text-xs font-medium mt-1">
                          {locale === 'zh' ? preset.nameZh : preset.name}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block font-mono-tech text-[10px] uppercase text-[#6E6960] mb-1">
                      {pick(locale, {
                        en: 'Studio Handle',
                        es: 'Firma de Estudio',
                        zh: '设计师署名',
                      })}
                    </label>
                    <input
                      type="text"
                      value={byokDraft.authorHandle}
                      onChange={(e) =>
                        setByokDraft({ ...byokDraft, authorHandle: e.target.value })
                      }
                      placeholder="@your_studio"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FAF8F4] text-xs font-mono-tech focus:outline-none ring-1 ring-[#141312]/10 focus:ring-[#141312]"
                    />
                  </div>

                  {(byokDraft.provider === 'gemini' ||
                    byokDraft.provider === 'openai-compatible') && (
                    <>
                      <div>
                        <label className="block font-mono-tech text-[10px] uppercase text-[#6E6960] mb-1">
                          API Key
                        </label>
                        <input
                          type="password"
                          value={byokDraft.apiKey}
                          onChange={(e) =>
                            setByokDraft({ ...byokDraft, apiKey: e.target.value })
                          }
                          placeholder={byokDraft.provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                          className="w-full px-3.5 py-2 rounded-xl bg-[#FAF8F4] text-xs font-mono-tech focus:outline-none ring-1 ring-[#141312]/10 focus:ring-[#141312]"
                        />
                      </div>
                      {byokDraft.provider === 'openai-compatible' && (
                        <div>
                          <label className="block font-mono-tech text-[10px] uppercase text-[#6E6960] mb-1">
                            API Base URL
                          </label>
                          <input
                            type="url"
                            value={byokDraft.baseUrl}
                            onChange={(e) =>
                              setByokDraft({ ...byokDraft, baseUrl: e.target.value })
                            }
                            placeholder="https://api.openai.com/v1"
                            className="w-full px-3.5 py-2 rounded-xl bg-[#FAF8F4] text-xs font-mono-tech focus:outline-none ring-1 ring-[#141312]/10 focus:ring-[#141312]"
                          />
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-mono-tech text-[10px] uppercase text-[#6E6960] mb-1">
                            Chat Model
                          </label>
                          <input
                            type="text"
                            value={byokDraft.chatModel}
                            onChange={(e) =>
                              setByokDraft({ ...byokDraft, chatModel: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] text-xs font-mono-tech focus:outline-none ring-1 ring-[#141312]/10 focus:ring-[#141312]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono-tech text-[10px] uppercase text-[#6E6960] mb-1">
                            Image Model
                          </label>
                          <input
                            type="text"
                            value={byokDraft.imageModel}
                            onChange={(e) =>
                              setByokDraft({ ...byokDraft, imageModel: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] text-xs font-mono-tech focus:outline-none ring-1 ring-[#141312]/10 focus:ring-[#141312]"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {byokDraft.provider === 'custom-agent' && (
                    <div>
                      <label className="block font-mono-tech text-[10px] uppercase text-[#6E6960] mb-1">
                        Custom Agent Endpoint URL
                      </label>
                      <input
                        type="url"
                        value={byokDraft.customAgentUrl}
                        onChange={(e) =>
                          setByokDraft({ ...byokDraft, customAgentUrl: e.target.value })
                        }
                        placeholder="https://your-agent.example.com/fashion-talk"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#FAF8F4] text-xs font-mono-tech focus:outline-none ring-1 ring-[#141312]/10 focus:ring-[#141312]"
                      />
                    </div>
                  )}
                </div>

                {byokResult && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      byokResult.ok
                        ? 'bg-[#2E5A44]/[0.08] text-[#2E5A44]'
                        : 'bg-red-50 text-red-800'
                    }`}
                  >
                    {byokResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{byokResult.message}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSaveConfig(byokDraft)}
                    className="px-5 py-2.5 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium transition-colors cursor-pointer"
                  >
                    {pick(locale, {
                      en: 'Save Settings',
                      es: 'Guardar Ajustes',
                      zh: '保存配置',
                    })}
                  </button>
                  <button
                    type="button"
                    disabled={testingByok}
                    onClick={async () => {
                      setTestingByok(true);
                      setByokResult(null);
                      onSaveConfig(byokDraft);
                      const res = await testByokConnection(byokDraft, locale);
                      setByokResult(res);
                      setTestingByok(false);
                    }}
                    className="px-4 py-2.5 rounded-full bg-[#141312]/[0.06] hover:bg-[#141312]/[0.12] text-[#141312] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {testingByok && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {pick(locale, {
                        en: testingByok ? 'Testing…' : 'Test Connection',
                        es: testingByok ? 'Probando…' : 'Probar Conexión',
                        zh: testingByok ? '测试中…' : '测试连接',
                      })}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
