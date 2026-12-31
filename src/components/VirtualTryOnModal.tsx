import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Scissors,
  Shirt,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { removeGarmentBackgroundClientSide } from '../engine/garmentCutout';
import { optimizeStudioPhotoFile } from '../engine/imageOptimizer';
import { copyTextSafe } from '../engine/nativeShare';
import {
  buildVirtualTryOnPromptPack,
  computeTryOnOverlayGeometry,
  CustomVtonEndpointConfig,
  loadCustomVtonConfig,
  runByokVirtualTryOn,
  saveCustomVtonConfig,
} from '../engine/virtualTryOnBridge';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { BYOKConfig, FashionDesign, Locale } from '../types/fashion';
import { GarmentIllustration } from './GarmentIllustration';

interface VirtualTryOnModalProps {
  open: boolean;
  design: FashionDesign;
  userHeightCm: number;
  byokConfig: BYOKConfig;
  locale: Locale;
  onApplyRenderedImage: (dataUrl: string) => void;
  onOpenByokSettings: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

/**
 * V2.5 Two-Tier Zero-Burn Virtual Try-On & Multi-Model Render Bridge ($0 Platform AI Burn):
 * - Tier 1 (Instant On-Device 2D Proportion Try-On): Overlays the garment SVG sketch or 2D cutout
 *   at exact shoulder-to-hem proportions on your mirror photo or calibrated studio mannequin.
 * - Tier 2 (BYOK Cloud Diffusion VTON): Connects directly from browser to Gemini Image (`gemini-2.5-flash-image`),
 *   fal.ai Leffa / IDM-VTON / Kling endpoint, or copies a zero-key VTON Prompt Pack for ChatGPT / 即梦 + ⌘V return!
 */
export const VirtualTryOnModal: React.FC<VirtualTryOnModalProps> = ({
  open,
  design,
  userHeightCm,
  byokConfig,
  locale,
  onApplyRenderedImage,
  onOpenByokSettings,
  onNotify,
  onClose,
}) => {
  const [tier, setTier] = useState<'instant-2d' | 'byok-ai'>('instant-2d');
  const [heightCm, setHeightCm] = useState<number>(userHeightCm);
  const [userMirrorPhoto, setUserMirrorPhoto] = useState<string | null>(null);
  const [overlaySource, setOverlaySource] = useState<'sketch' | 'cutout'>('sketch');
  const [garmentCutoutUrl, setGarmentCutoutUrl] = useState<string | null>(null);
  const [cuttingGarment, setCuttingGarment] = useState(false);
  const [verticalOffsetPct, setVerticalOffsetPct] = useState<number>(0);
  const [scaleAdjust, setScaleAdjust] = useState<number>(1);

  const [vtonProvider, setVtonProvider] = useState<'gemini-byok' | 'fal-vton' | 'prompt-pack'>(
    byokConfig.apiKey.trim() ? 'gemini-byok' : 'prompt-pack',
  );
  const [customVton, setCustomVton] = useState<CustomVtonEndpointConfig>(() =>
    loadCustomVtonConfig(),
  );
  const [runningVton, setRunningVton] = useState(false);
  const [vtonResultUrl, setVtonResultUrl] = useState<string | null>(null);
  const [vtonError, setVtonError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const mirrorInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHeightCm(userHeightCm);
  }, [userHeightCm]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            void optimizeStudioPhotoFile(blob).then((opt) => {
              if (tier === 'byok-ai') {
                setVtonResultUrl(opt.dataUrl);
                onNotify(
                  pick(locale, {
                    en: 'Pasted AI try-on render! Click "Apply to Studio Stage" to compare.',
                    es: 'Render pegado. Pulsa Aplicar al Estudio.',
                    zh: '已贴入 AI 试穿成片！点击「应用到改款工作台」即可滑动对比。',
                  }),
                );
              } else {
                setUserMirrorPhoto(opt.dataUrl);
              }
            });
            break;
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
  }, [open, tier, locale, onClose, onNotify]);

  const geom = useMemo(
    () =>
      computeTryOnOverlayGeometry(
        design.dna.length,
        design.dna.silhouette,
        heightCm,
        locale,
      ),
    [design.dna.length, design.dna.silhouette, heightCm, locale],
  );

  const promptPack = useMemo(
    () => buildVirtualTryOnPromptPack(design, heightCm, locale),
    [design, heightCm, locale],
  );

  if (!open) return null;

  const title = getLocalizedTitle(design, locale);
  const visual = resolveArtDirectionVisual(design);

  const handlePrepareCutoutOverlay = async () => {
    setOverlaySource('cutout');
    if (garmentCutoutUrl) return;
    setCuttingGarment(true);
    try {
      const res = await removeGarmentBackgroundClientSide(visual.imageUrl, {
        plate: 'transparent',
      });
      setGarmentCutoutUrl(res.dataUrl);
    } catch {
      setGarmentCutoutUrl(visual.imageUrl);
    } finally {
      setCuttingGarment(false);
    }
  };

  const handleRunCloudVton = async () => {
    if (vtonProvider === 'prompt-pack') return;
    setRunningVton(true);
    setVtonError(null);
    try {
      saveCustomVtonConfig(customVton);
      const url = await runByokVirtualTryOn({
        mode: vtonProvider,
        design,
        userPhotoDataUrl: userMirrorPhoto,
        userHeightCm: heightCm,
        byokConfig,
        customVton,
        locale,
      });
      setVtonResultUrl(url);
      onNotify(
        pick(locale, {
          en: 'Virtual try-on generated via your own AI key ($0 platform markup)!',
          es: 'Prueba virtual generada con tu propia clave IA.',
          zh: '已通过你的个人 AI 密钥生成虚拟试穿图（零平台加价）！',
        }),
      );
    } catch (err) {
      setVtonError(err instanceof Error ? err.message : 'Virtual try-on failed.');
    } finally {
      setRunningVton(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[88] bg-black/58 backdrop-blur-[8px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Virtual Try-On & Render Bridge"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-3xl max-h-[93dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 space-y-5 animate-sheet-up sm:animate-modal-pop"
      >
        <input
          ref={mirrorInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              void optimizeStudioPhotoFile(f).then((opt) => setUserMirrorPhoto(opt.dataUrl));
            }
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[var(--signal-vermilion)]">
              <Shirt className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'VIRTUAL TRY-ON & BYOK RENDER BRIDGE ($0 PLATFORM BURN)',
                  es: 'PRUEBA VIRTUAL 2D + PUENTE BYOK IA',
                  zh: '端侧 2D 比例试穿 + 自带密钥（BYOK）多模型试穿桥',
                })}
              </span>
            </span>
            <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] mt-0.5">
              {title} · {heightCm} cm
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full ft-wash flex items-center justify-center cursor-pointer"
            aria-label="Close virtual try-on"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Tier Selector */}
        <div className="grid grid-cols-2 p-1 rounded-full ft-wash text-xs font-medium">
          <button
            type="button"
            onClick={() => setTier('instant-2d')}
            className={`py-2 rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tier === 'instant-2d' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Scissors className="w-3.5 h-3.5 text-[var(--signal-sage)]" />
            <span>
              {pick(locale, {
                en: '1 · Instant 2D Silhouette Overlay ($0)',
                es: '1 · Superposición 2D Instantánea ($0)',
                zh: '1 · 零密钥端侧 2D 比例试穿 ($0)',
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTier('byok-ai')}
            className={`py-2 rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tier === 'byok-ai' ? 'ft-pill-active' : 'ft-secondary'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
            <span>
              {pick(locale, {
                en: '2 · BYOK AI Diffusion Try-On',
                es: '2 · Prueba IA con Tu Propia Clave',
                zh: '2 · 个人 AI 密钥高清上身渲染',
              })}
            </span>
          </button>
        </div>

        {tier === 'instant-2d' ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left 3:4 Mirror / Mannequin Proportion Stage */}
            <div className="md:col-span-6 w-full min-w-0 relative aspect-[3/4] rounded-2xl overflow-hidden ft-wash ring-1 ring-[var(--whisper-line)] flex items-center justify-center">
              {userMirrorPhoto ? (
                <img
                  src={userMirrorPhoto}
                  alt="Your mirror frame"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                /* Built-in Architectural Calibration Mannequin Axis */
                <svg
                  viewBox="0 0 300 400"
                  className="w-full h-full opacity-45"
                  aria-hidden="true"
                >
                  <line x1="30" y1="76" x2="270" y2="76" stroke="currentColor" strokeDasharray="3 4" strokeOpacity="0.35" />
                  <line x1="30" y1="368" x2="270" y2="368" stroke="currentColor" strokeOpacity="0.45" />
                  <circle cx="150" cy="48" r="18" fill="currentColor" fillOpacity="0.18" />
                  <path
                    d="M112 78 C126 72 174 72 188 78 L178 168 L184 366 L158 366 L150 225 L142 366 L116 366 L122 168 Z"
                    fill="currentColor"
                    fillOpacity="0.15"
                  />
                </svg>
              )}

              {/* Proportionally Scaled Garment Overlay */}
              <div
                className="absolute left-1/2 -translate-x-1/2 pointer-events-none transition-all duration-200 flex items-start justify-center"
                style={{
                  top: `${geom.topPct + verticalOffsetPct}%`,
                  width: `${geom.widthPct * scaleAdjust}%`,
                  height: `${geom.heightPct * scaleAdjust}%`,
                }}
              >
                {overlaySource === 'cutout' ? (
                  cuttingGarment ? (
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--signal-vermilion)] mt-12" />
                  ) : (
                    <img
                      src={garmentCutoutUrl || visual.imageUrl}
                      alt={title}
                      className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.25)]"
                    />
                  )
                ) : (
                  <div className="w-full h-full opacity-92 drop-shadow-[0_12px_20px_rgba(0,0,0,0.18)]">
                    <GarmentIllustration dna={design.dna} view="front" />
                  </div>
                )}
              </div>

              <span className="absolute bottom-2.5 left-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-[#141416]/80 backdrop-blur-md text-white text-[10.5px] flex items-center justify-between">
                <span>
                  {heightCm}cm · {geom.hemClearanceCm}cm{' '}
                  {pick(locale, { en: 'floor clear', es: 'al suelo', zh: '离地余量' })}
                </span>
                <span>{design.dna.fabrics[0]?.weightGsm ?? 220} gsm</span>
              </span>
            </div>

            {/* Right Calibration Controls */}
            <div className="md:col-span-6 w-full min-w-0 space-y-4">
              <div className="p-4 rounded-2xl ft-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {pick(locale, {
                      en: 'Your Full-Length Mirror Photo',
                      es: 'Tu Foto de Espejo',
                      zh: '上传你的全身镜拍图（仅保存在本地）',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => mirrorInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-full ft-btn-primary text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>
                      {userMirrorPhoto
                        ? pick(locale, { en: 'Change Photo', es: 'Cambiar', zh: '更换照片' })
                        : pick(locale, { en: 'Upload Photo', es: 'Subir Foto', zh: '上传全身照' })}
                    </span>
                  </button>
                </div>

                <div className="inline-flex p-0.5 rounded-full ft-wash text-[11px] w-full">
                  <button
                    type="button"
                    onClick={() => setOverlaySource('sketch')}
                    className={`flex-1 py-1.5 rounded-full cursor-pointer ${
                      overlaySource === 'sketch' ? 'ft-pill-active' : 'ft-muted'
                    }`}
                  >
                    {pick(locale, {
                      en: 'Technical Silhouette',
                      es: 'Silueta Técnica',
                      zh: '线稿廓形叠图',
                    })}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePrepareCutoutOverlay()}
                    className={`flex-1 py-1.5 rounded-full cursor-pointer ${
                      overlaySource === 'cutout' ? 'ft-pill-active' : 'ft-muted'
                    }`}
                  >
                    {pick(locale, {
                      en: '2D Photo Cutout',
                      es: 'Recorte 2D',
                      zh: '2D 实拍净底叠图',
                    })}
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl ft-card space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="ft-secondary">
                      {pick(locale, { en: 'Wearer Height', es: 'Altura', zh: '试穿者身高' })}
                    </span>
                    <span className="font-mono-tech font-semibold">{heightCm} cm</span>
                  </div>
                  <input
                    type="range"
                    min={148}
                    max={196}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value))}
                    className="atelier-slider"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="ft-secondary">
                      {pick(locale, { en: 'Shoulder Anchor Offset', es: 'Posición Hombro', zh: '肩线对齐微调' })}
                    </span>
                    <span className="font-mono-tech">{verticalOffsetPct > 0 ? `+${verticalOffsetPct}` : verticalOffsetPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={14}
                    value={verticalOffsetPct}
                    onChange={(e) => setVerticalOffsetPct(Number(e.target.value))}
                    className="atelier-slider"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="ft-secondary">
                      {pick(locale, { en: 'Camera Distance Scale', es: 'Escala de Cámara', zh: '拍摄远近缩放' })}
                    </span>
                    <span className="font-mono-tech">{Math.round(scaleAdjust * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.25}
                    step={0.02}
                    value={scaleAdjust}
                    onChange={(e) => setScaleAdjust(Number(e.target.value))}
                    className="atelier-slider"
                  />
                </div>

                <p className="text-[11.5px] ft-secondary leading-relaxed pt-1">
                  {geom.drapeNote}
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* TIER 2: BYOK MULTI-MODEL VIRTUAL TRY-ON BRIDGE */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  id: 'prompt-pack' as const,
                  en: 'Zero-Key Prompt Pack (ChatGPT / 即梦 + ⌘V)',
                  es: 'Pack sin Clave (ChatGPT + ⌘V)',
                  zh: '零密钥提示词包（ChatGPT / 即梦出图后 ⌘V 贴回）',
                },
                {
                  id: 'gemini-byok' as const,
                  en: 'Gemini 2.5 Flash Image (My Key)',
                  es: 'Gemini 2.5 Flash Image (Mi Clave)',
                  zh: 'Gemini 2.5 Flash Image（我的密钥直连）',
                },
                {
                  id: 'fal-vton' as const,
                  en: 'Leffa / IDM-VTON Endpoint (fal.ai Key)',
                  es: 'Endpoint Leffa / IDM-VTON (fal.ai)',
                  zh: 'Leffa / IDM-VTON 专用试穿接口（自带 Key）',
                },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVtonProvider(m.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs cursor-pointer ${
                    vtonProvider === m.id ? 'ft-pill-active' : 'ft-pill'
                  }`}
                >
                  {pick(locale, m)}
                </button>
              ))}
            </div>

            {vtonProvider === 'prompt-pack' && (
              <div className="p-4 rounded-2xl ft-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {pick(locale, {
                      en: 'Copy Calibrated VTON Brief → Paste Render Here (⌘V)',
                      es: 'Copia el Prompt VTON → Pega el Render Aquí (⌘V)',
                      zh: '一键复制身高定标试穿词 → 在你的 AI 生成后按 ⌘V 贴回',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void copyTextSafe(promptPack).then((ok) => {
                        if (!ok) return;
                        setCopiedPrompt(true);
                        setTimeout(() => setCopiedPrompt(false), 1800);
                        onNotify(
                          pick(locale, {
                            en: 'VTON prompt copied! Drop your photo + this prompt into ChatGPT/Gemini/Jimeng, then press ⌘V here.',
                            es: 'Prompt VTON copiado.',
                            zh: '虚拟试穿提示词已复制！连同你的照片发给 ChatGPT / 即梦 / 豆包，生成后回到此处按 ⌘V 即可上台对比。',
                          }),
                        );
                      });
                    }}
                    className="px-3.5 py-1.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{pick(locale, { en: 'Copy VTON Prompt', es: 'Copiar Prompt', zh: '复制试穿提示词' })}</span>
                  </button>
                </div>
                <pre className="text-[11.5px] ft-secondary ft-wash p-3.5 rounded-xl whitespace-pre-wrap font-sans leading-relaxed select-all">
                  {promptPack}
                </pre>
              </div>
            )}

            {vtonProvider === 'gemini-byok' && (
              <div className="p-4 rounded-2xl ft-card space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="ft-secondary">
                    {byokConfig.apiKey.trim()
                      ? pick(locale, {
                          en: `Connected to ${byokConfig.imageModel || 'gemini-2.5-flash-image'} in your browser.`,
                          es: `Conectado a ${byokConfig.imageModel || 'gemini-2.5-flash-image'}.`,
                          zh: `已就绪：浏览器直连你的 ${byokConfig.imageModel || 'gemini-2.5-flash-image'} 密钥。`,
                        })
                      : pick(locale, {
                          en: 'No Gemini API key saved in browser yet.',
                          es: 'Aún no has guardado tu clave Gemini.',
                          zh: '当前浏览器尚未配置你的 Gemini API Key。',
                        })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => mirrorInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-full ft-pill text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>
                        {userMirrorPhoto
                          ? pick(locale, { en: 'Mirror Photo ✓', es: 'Foto ✓', zh: '全身照已就绪 ✓' })
                          : pick(locale, { en: '+ Optional Mirror Photo', es: '+ Foto Espejo', zh: '+ 上传真人照（可选）' })}
                      </span>
                    </button>
                    {!byokConfig.apiKey.trim() && (
                      <button
                        type="button"
                        onClick={onOpenByokSettings}
                        className="px-3 py-1.5 rounded-full ft-pill-active text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{pick(locale, { en: 'Set My Key', es: 'Configurar Clave', zh: '填写我的密钥' })}</span>
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={runningVton || !byokConfig.apiKey.trim()}
                  onClick={() => void handleRunCloudVton()}
                  className="w-full py-2.5 rounded-full ft-btn-primary disabled:opacity-35 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {runningVton ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                  <span>
                    {pick(locale, {
                      en: 'Generate Editorial Try-On Render (My Gemini Key)',
                      es: 'Generar Prueba Virtual (Mi Clave Gemini)',
                      zh: '用我的 Gemini 密钥直接生成上身大片',
                    })}
                  </span>
                </button>
              </div>
            )}

            {vtonProvider === 'fal-vton' && (
              <div className="p-4 rounded-2xl ft-card space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10.5px] font-mono-tech uppercase ft-muted mb-1">
                      VTON Endpoint (Leffa / IDM-VTON / Kling)
                    </label>
                    <input
                      type="url"
                      value={customVton.endpointUrl}
                      onChange={(e) =>
                        setCustomVton((c) => ({ ...c, endpointUrl: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl ft-wash text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-mono-tech uppercase ft-muted mb-1">
                      Your fal.ai / Endpoint Key (Stored Locally Only)
                    </label>
                    <input
                      type="password"
                      value={customVton.apiKey}
                      onChange={(e) =>
                        setCustomVton((c) => ({ ...c, apiKey: e.target.value }))
                      }
                      placeholder="key_id:key_secret"
                      className="w-full px-3.5 py-2 rounded-xl ft-wash text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => mirrorInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-full ft-pill text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {userMirrorPhoto
                        ? pick(locale, { en: 'Mirror Photo Ready ✓', es: 'Foto Lista ✓', zh: '真人全身照已上传 ✓' })
                        : pick(locale, { en: '1 · Upload Mirror Photo', es: '1 · Subir Foto', zh: '1 · 先上传全身镜拍图' })}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={runningVton || !customVton.apiKey.trim() || !userMirrorPhoto}
                    onClick={() => void handleRunCloudVton()}
                    className="px-5 py-2 rounded-full ft-btn-primary disabled:opacity-35 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {runningVton ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>
                      {pick(locale, {
                        en: '2 · Run Diffusion Try-On',
                        es: '2 · Ejecutar VTON',
                        zh: '2 · 运行虚拟试穿扩散模型',
                      })}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {vtonError && <p className="text-xs text-[var(--signal-vermilion)]">{vtonError}</p>}

            {vtonResultUrl && (
              <div className="p-4 rounded-2xl ft-card flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={vtonResultUrl}
                  alt="Virtual try-on result"
                  className="w-32 aspect-[3/4] rounded-xl object-cover"
                />
                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <p className="text-sm font-semibold">
                    {pick(locale, {
                      en: 'Try-On Render Ready',
                      es: 'Render de Prueba Listo',
                      zh: '虚拟试穿渲染已完成',
                    })}
                  </p>
                  <p className="text-xs ft-secondary">
                    {pick(locale, {
                      en: 'Apply this render to the main studio stage to inspect details or drag the Before / After slider.',
                      es: 'Aplica este render al escenario principal para comparar Antes / Después.',
                      zh: '一键应用至主工作台，即可与原版进行 Before / After 滑动对比或导出海报。',
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyRenderedImage(vtonResultUrl);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-full ft-btn-primary text-xs font-medium cursor-pointer"
                  >
                    {pick(locale, {
                      en: 'Apply to Studio Stage',
                      es: 'Aplicar al Escenario',
                      zh: '应用到改款工作台对比',
                    })}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
