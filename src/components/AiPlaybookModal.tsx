import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Award,
  Check,
  Copy,
  IdCard,
  Megaphone,
  Terminal,
  Wand2,
  X,
} from 'lucide-react';
import type { SupportModalFocus } from './SupportProjectModal';
import {
  buildAiCreationAndMarketingPlaybook,
} from '../engine/aiPlaybookBuilder';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { copyTextSafe } from '../engine/nativeShare';
import { FashionDesign, Locale } from '../types/fashion';

interface AiPlaybookModalProps {
  open: boolean;
  design: FashionDesign;
  customVisualPrompt?: string;
  variantLabel?: string;
  previewImageUrl?: string;
  defaultStudioHandle?: string | null;
  locale: Locale;
  onOpenMyCard?: (handle: string) => void;
  onOpenProtocolHub?: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onClose: () => void;
}

type PlaybookStepTab = 'visual-recipe' | 'agent-mcp' | 'card-marketing';

/**
 * Public-Good "Teach Creators How to Make & Market With Their Own AI" Modal:
 * Turns pre-processed AI demos into an actionable, $0-platform-cost education & promotion kit:
 * 1. Exact silhouette-locked visual generation recipe (ChatGPT / Nano Banana / Midjourney / Flux / Jimeng).
 * 2. 1-click Agent MCP instruction (critique + publish straight to @handle calling card).
 * 3. Social launch & @handle.fashiontalk.app calling-card marketing copy.
 */
export const AiPlaybookModal: React.FC<AiPlaybookModalProps> = ({
  open,
  design,
  customVisualPrompt,
  variantLabel,
  previewImageUrl,
  defaultStudioHandle,
  locale,
  onOpenMyCard,
  onOpenProtocolHub,
  onOpenSupportModal,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PlaybookStepTab>('visual-recipe');
  const [handleInput, setHandleInput] = useState<string>(() =>
    (defaultStudioHandle || design.authorHandle || 'your_studio').replace(/^@+/, ''),
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setHandleInput(
      (defaultStudioHandle || design.authorHandle || 'your_studio').replace(/^@+/, ''),
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, defaultStudioHandle, design.authorHandle, onClose]);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://fashiontalk.app';

  const playbook = useMemo(
    () =>
      buildAiCreationAndMarketingPlaybook(design, {
        customVisualPrompt,
        variantLabel,
        studioHandle: handleInput,
        origin,
        locale,
      }),
    [design, customVisualPrompt, variantLabel, handleInput, origin, locale],
  );

  if (!open) return null;

  const copyBlock = async (key: string, text: string) => {
    if (await copyTextSafe(text)) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const garmentTitle = getLocalizedTitle(design, locale);

  return createPortal(
    <div
      className="fixed inset-0 z-[88] bg-black/50 backdrop-blur-[8px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pick(locale, {
          en: 'Replicate & Market With Your Own AI',
          es: 'Crear y Promocionar con tu Propia IA',
          zh: '用你自己的 AI 复刻同款效果并借数字名片宣发',
        })}
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-8 pb-safe space-y-5 animate-sheet-up sm:animate-modal-pop"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--ink)]/15 mx-auto -mt-1" />
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-couture text-2xl sm:text-3xl font-medium leading-tight">
              {pick(locale, {
                en: 'Replicate with your AI & Calling Card.',
                es: 'Créalo con tu IA y promociona tu Tarjeta.',
                zh: '用你自己的 AI 复刻，并用专属名片引流。',
              })}
            </h2>
            <p className="text-xs ft-secondary">
              {pick(locale, {
                en: `Copy the verified visual prompt, MCP command, or social launch post for “${garmentTitle}”.`,
                es: `Copia el prompt visual, comando MCP o texto social para «${garmentTitle}».`,
                zh: `一键复制「${garmentTitle}」已验证的生图提示词、Agent 指令或社媒引流文案。`,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close AI playbook"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target @handle Customizer Row */}
        <div className="rounded-2xl ft-wash px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {previewImageUrl && (
              <img
                src={previewImageUrl}
                alt={garmentTitle}
                className="w-9 h-12 rounded-lg object-cover object-top shrink-0 ring-1 ring-black/10"
              />
            )}
            <div className="min-w-0">
              <p className="font-medium truncate">
                {variantLabel || garmentTitle}
              </p>
              <p className="text-[11px] ft-muted truncate">
                {pick(locale, {
                  en: 'Personalize links with your studio @handle:',
                  es: 'Personaliza los enlaces con tu @handle:',
                  zh: '填入你的工作室 @handle 自动生成专属引流链接：',
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-full ft-card px-3 py-1.5 shrink-0">
            <span className="text-[11px] ft-muted font-mono-tech">fashiontalk.app/@</span>
            <input
              type="text"
              value={handleInput}
              onChange={(e) =>
                setHandleInput(
                  e.target.value
                    .toLowerCase()
                    .replace(/^@+/, '')
                    .replace(/[^a-z0-9_-]+/g, '')
                    .slice(0, 24),
                )
              }
              className="w-28 bg-transparent text-xs font-mono-tech font-medium focus:outline-none"
              aria-label="Your studio handle"
            />
          </div>
        </div>

        {/* 3-Step Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl ft-wash text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('visual-recipe')}
            className={`py-2 px-2.5 rounded-xl font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              activeTab === 'visual-recipe' ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {pick(locale, {
                en: '1 · AI Image Recipe',
                es: '1 · Prompt Visual',
                zh: '1 · 生图改款配方',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('agent-mcp')}
            className={`py-2 px-2.5 rounded-xl font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              activeTab === 'agent-mcp' ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {pick(locale, {
                en: '2 · Agent MCP Brief',
                es: '2 · Agente MCP',
                zh: '2 · Agent 联动发布',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('card-marketing')}
            className={`py-2 px-2.5 rounded-xl font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              activeTab === 'card-marketing' ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {pick(locale, {
                en: '3 · Card Marketing',
                es: '3 · Difusión Social',
                zh: '3 · 名片社媒宣发',
              })}
            </span>
          </button>
        </div>

        {/* Step Content Panel */}
        {activeTab === 'visual-recipe' && (
          <div className="rounded-2xl ft-card p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">
                  {pick(locale, {
                    en: 'Silhouette-Locked AI Re-Materialization Prompt',
                    es: 'Prompt de Re-Materialización con Silueta Bloqueada',
                    zh: '「锁定版型 · 仅重塑面料与比例」AI 视觉提示词',
                  })}
                </h3>
                <p className="text-[11.5px] ft-secondary mt-0.5">
                  {pick(locale, {
                    en: 'Attach the v1 look photo (or your own sketch) in ChatGPT, Gemini Nano Banana, Midjourney (--sref / --oref), Flux, or Jimeng and paste this structured recipe:',
                    es: 'Adjunta la foto v1 en ChatGPT, Gemini, Midjourney o Flux y pega esta receta estructurada:',
                    zh: '在 ChatGPT、Gemini (Nano Banana)、即梦、Midjourney 或 Flux 中上传原版服装图，粘贴以下结构化配方即可做出同款高清改款图：',
                  })}
                </p>
              </div>
            </div>

            <pre className="p-3.5 rounded-xl ft-wash text-[11.5px] font-mono-tech whitespace-pre-wrap break-words leading-relaxed select-all">
              {playbook.visualPrompt}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] ft-muted">
                {pick(locale, {
                  en: 'Tip: Once generated, upload your new image into Studio → Upload Look to attach XS–XL grading & .DXF CAD!',
                  es: 'Consejo: Sube tu imagen generada al Estudio para obtener tabla XS–XL y CAD .DXF.',
                  zh: '做好图后点「新建设计 → 上传照片」，系统将自动为你补齐 XS–XL 放码表与 1:1 .DXF 纸样！',
                })}
              </span>
              <button
                type="button"
                onClick={() => void copyBlock('visual', playbook.visualPrompt)}
                className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedKey === 'visual' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'visual'
                    ? pick(locale, { en: 'Copied Recipe!', es: '¡Copiado!', zh: '已复制生图配方！' })
                    : pick(locale, { en: 'Copy AI Image Recipe', es: 'Copiar Receta IA', zh: '一键复制生图配方' })}
                </span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'agent-mcp' && (
          <div className="rounded-2xl ft-card p-5 space-y-3.5">
            <div>
              <h3 className="text-sm font-semibold">
                {pick(locale, {
                  en: 'Paste Into Your Personal Agent (Claude, Cursor, ChatGPT, OpenClaw)',
                  es: 'Pega en tu Agente Personal (Claude, Cursor, ChatGPT)',
                  zh: '发给你自己的 AI Agent（Claude / Cursor / ChatGPT / OpenClaw）',
                })}
              </h3>
              <p className="text-[11.5px] ft-secondary mt-0.5">
                {pick(locale, {
                  en: 'Your own agent connects to our open 12-tool MCP server to audit fit physics, match 1–25 pc sample rooms, and publish directly to your @handle card:',
                  es: 'Tu agente usa nuestro servidor MCP de 12 herramientas para auditar tallas y publicar en tu tarjeta @handle:',
                  zh: '无需消耗平台 Token——让你的个人 Agent 直连我们的 12 工具开放 MCP，自动审版、匹配小单样衣房并同步到你的名片：',
                })}
              </p>
            </div>

            <pre className="p-3.5 rounded-xl ft-wash text-[11.5px] font-mono-tech whitespace-pre-wrap break-words leading-relaxed select-all">
              {playbook.agentMcpPrompt}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {onOpenProtocolHub && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProtocolHub();
                  }}
                  className="px-3.5 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>
                    {pick(locale, {
                      en: 'Open 12-Tool MCP Sandbox',
                      es: 'Abrir Sandbox MCP',
                      zh: '打开 12 工具 MCP 演练台',
                    })}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void copyBlock('mcp', playbook.agentMcpPrompt)}
                className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ml-auto"
              >
                {copiedKey === 'mcp' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'mcp'
                    ? pick(locale, { en: 'Copied Command!', es: '¡Copiado!', zh: '已复制 Agent 指令！' })
                    : pick(locale, { en: 'Copy Agent Instruction', es: 'Copiar Instrucción', zh: '复制给我的 Agent' })}
                </span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'card-marketing' && (
          <div className="rounded-2xl ft-card p-5 space-y-3.5">
            <div>
              <h3 className="text-sm font-semibold">
                {pick(locale, {
                  en: 'Turn Social Views Into Studio Traffic & Low-Return Orders',
                  es: 'Convierte Vistas Sociales en Tráfico a tu Tarjeta Digital',
                  zh: '自发性社媒宣发模板 · 把公域流量沉淀到你的专属名片',
                })}
              </h3>
              <p className="text-[11.5px] ft-secondary mt-0.5">
                {pick(locale, {
                  en: 'Post your v1 → v2 visual comparison on Instagram, TikTok, X, or RedNote with this caption. Visitors land on your @handle card, test their height fit, and external AI agents index your studio automatically:',
                  es: 'Publica tu comparación v1 → v2 en TikTok, IG o X con este copy apuntando a tu tarjeta @handle:',
                  zh: '在 TikTok、X、Instagram 或小红书发布你的 v1→v2 改款对比图并附上此文案：读者点进你的专属名片即可自测身高衣长，全球 AI Agent 也能通过开放名录自动推荐你的工作室：',
                })}
              </p>
            </div>

            <pre className="p-3.5 rounded-xl ft-wash text-[11.5px] whitespace-pre-wrap break-words leading-relaxed select-all">
              {playbook.socialLaunchCopy}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {onOpenMyCard && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMyCard(handleInput || 'lin_atelier');
                  }}
                  className="px-3.5 py-2 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <IdCard className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>
                    {pick(locale, {
                      en: `Preview @${handleInput || 'lin_atelier'} Calling Card`,
                      es: `Ver Tarjeta @${handleInput || 'lin_atelier'}`,
                      zh: `预览 @${handleInput || 'lin_atelier'} 数字名片`,
                    })}
                  </span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void copyBlock('social', playbook.socialLaunchCopy)}
                className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ml-auto"
              >
                {copiedKey === 'social' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'social'
                    ? pick(locale, { en: 'Copied Launch Copy!', es: '¡Copiado!', zh: '已复制宣发文案！' })
                    : pick(locale, { en: 'Copy Social Launch Copy', es: 'Copiar Copy Social', zh: '一键复制名片宣发文案' })}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Contextual Studio Pro & Public-Good Growth Nudge */}
        {onOpenSupportModal && (
          <div className="rounded-2xl ft-wash px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <Award className="w-4 h-4 text-[var(--signal-vermilion)] shrink-0 mt-0.5" />
              <p className="ft-secondary leading-relaxed">
                {pick(locale, {
                  en: 'Want Claude, ChatGPT & Cursor agents to rank your @handle studio first in shopper discovery + white-label Shopify fit embeds?',
                  es: '¿Quieres prioridad cuando agentes IA recomienden tu estudio @handle y widget Shopify marca blanca?',
                  zh: '希望外部 AI Agent 检索时优先推荐你的 @handle 工作室，并启用无水印独立站防退货组件？',
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSupportModal('studio_pro');
              }}
              className="px-3.5 py-1.5 rounded-full ft-pill-active text-[11.5px] font-medium inline-flex items-center gap-1 shrink-0 self-start sm:self-center cursor-pointer"
            >
              <span>
                {pick(locale, {
                  en: 'Studio Pro · $5/mo',
                  es: 'Studio Pro · $5/mes',
                  zh: '了解 Studio Pro ($5/月)',
                })}
              </span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
