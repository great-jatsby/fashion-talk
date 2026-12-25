import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CloudUpload,
  Columns2,
  Copy,
  Download,
  Eye,
  Heart,
  Loader2,
  MessageSquare,
  Mic,
  Ruler,
  Scale,
  Scissors,
  Send,
  Share2,
  Shirt,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedTitle, getLocalizedVoiceQuote } from '../data/lookLocalization';
import { postDesignComment, subscribeDesignComments } from '../engine/convexBridge';
import type { DesignCritiqueReport } from '../engine/designCritiqueEngine';
import {
  cmToFeetInches,
  evaluateGarmentFit,
  extractFitProfileFromUtterance,
  FitEvaluationResult,
  formatBuildLabel,
} from '../engine/fitPhysics';
import { computeGarmentDiff } from '../engine/garmentDiff';
import type { AnatomyZoneId, GarmentAnatomyPin } from '../engine/garmentHotspots';
import type { CuratedOutfitFormula } from '../engine/outfitComposer';
import type { QuickstartTab } from '../engine/routeResolver';
import { computeGarmentStageMat, resolveArtDirectionVisual } from '../engine/visualDirector';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { useVoicePlayback } from '../hooks/useVoicePlayback';
import {
  BodyBuild,
  BYOKConfig,
  FashionDesign,
  InspirationComment,
  Locale,
  StudioBackdrop,
  UserFitProfile,
} from '../types/fashion';
import { GarmentImage } from './GarmentImage';
import { PatternBlockIcon, TailorRuleIcon, WovenLabelIcon } from './AtelierIcons';
import type { SupportModalFocus } from './SupportProjectModal';

const AiPlaybookModal = lazy(() =>
  import('./AiPlaybookModal').then((m) => ({ default: m.AiPlaybookModal })),
);
const BeforeAfterSlider = lazy(() =>
  import('./BeforeAfterSlider').then((m) => ({ default: m.BeforeAfterSlider })),
);
const CompareFitModal = lazy(() =>
  import('./CompareFitModal').then((m) => ({ default: m.CompareFitModal })),
);
const CutSheetModal = lazy(() =>
  import('./CutSheetModal').then((m) => ({ default: m.CutSheetModal })),
);
const GarmentIllustration = lazy(() =>
  import('./GarmentIllustration').then((m) => ({ default: m.GarmentIllustration })),
);
const ShareKitModal = lazy(() =>
  import('./ShareKitModal').then((m) => ({ default: m.ShareKitModal })),
);
const VoiceCaptureSheet = lazy(() =>
  import('./VoiceCaptureSheet').then((m) => ({ default: m.VoiceCaptureSheet })),
);
const WillItDragModal = lazy(() =>
  import('./WillItDragModal').then((m) => ({ default: m.WillItDragModal })),
);
const VirtualTryOnModal = lazy(() =>
  import('./VirtualTryOnModal').then((m) => ({ default: m.VirtualTryOnModal })),
);
const MicroBatchModal = lazy(() =>
  import('./MicroBatchModal').then((m) => ({ default: m.MicroBatchModal })),
);

const BODY_BUILDS: BodyBuild[] = ['petite', 'balanced', 'broad', 'curvy', 'tall'];

const COLOR_DYES = [
  { hex: '#ECE8DF', en: 'Ivory', es: 'Marfil', zh: '月白', promptEn: 'Change color to moonlight alabaster ivory', promptEs: 'Cambiar color a marfil alabastro', promptZh: '色调换成月光瓷白' },
  { hex: '#D8CEBD', en: 'Warm Oat', es: 'Avena', zh: '燕麦色', promptEn: 'Change color to warm oat beige', promptEs: 'Cambiar color a avena cálida', promptZh: '色调换成暖调燕麦色' },
  { hex: '#1E3A3A', en: 'Ink Teal', es: 'Verde Tinta', zh: '墨青', promptEn: 'Change color to rain ink teal', promptEs: 'Cambiar color a verde tinta', promptZh: '色调换成雨夜墨青' },
  { hex: '#191A1C', en: 'Charcoal', es: 'Carbón', zh: '曜黑', promptEn: 'Change color to obsidian noir', promptEs: 'Cambiar color a negro obsidiana', promptZh: '色调换成暗夜曜黑' },
  { hex: '#8E2329', en: 'Crimson', es: 'Carmesí', zh: '绯红', promptEn: 'Change color to glazed crimson', promptEs: 'Cambiar color a carmesí', promptZh: '色调换成釉面绯红' },
];

const QUICK_FABRICS = [
  { id: 'linen', en: 'Washed Linen', es: 'Lino Lavado', zh: '水洗亚麻', promptEn: 'Switch fabric to washed Belgian linen', promptEs: 'Cambiar tejido a lino lavado', promptZh: '面料换成水洗比利时亚麻' },
  { id: 'silk', en: 'Matte Silk', es: 'Seda Mate', zh: '哑光真丝', promptEn: 'Switch fabric to heavy matte mulberry silk', promptEs: 'Cambiar tejido a seda mate pesada', promptZh: '面料换成重磅哑光桑蚕丝' },
  { id: 'wool', en: 'Oat Wool', es: 'Lana Avena', zh: '燕麦羊毛呢', promptEn: 'Switch fabric to warm oat double-faced wool', promptEs: 'Cambiar tejido a lana avena', promptZh: '面料换成暖调燕麦双面羊毛呢' },
  { id: 'denim', en: 'Raw Denim', es: 'Denim Crudo', zh: '原浆丹宁', promptEn: 'Switch fabric to raw indigo selvedge denim', promptEs: 'Cambiar tejido a denim índigo', promptZh: '面料换成原浆靛蓝赤耳牛仔' },
];

const QUICK_LENGTH_CUT = [
  { id: 'cropped', en: 'Cropped', es: 'Corto', zh: '高腰短款', promptEn: 'Shorten length to clean cropped high-waist proportion', promptEs: 'Acortar a corte cropped', promptZh: '衣长改成利落高腰短款' },
  { id: 'midi', en: 'Midi Length', es: 'Largo Midi', zh: '中长款', promptEn: 'Adjust length to clean midi proportion', promptEs: 'Cambiar largo a proporción midi', promptZh: '衣长改成中长款比例' },
  { id: 'belt', en: 'Add Belt', es: 'Con Cinturón', zh: '加长腰带', promptEn: 'Add sculptural draped waist belt', promptEs: 'Añadir cinturón drapeado', promptZh: '加一条自然垂坠的长腰带' },
  { id: 'mandarin', en: 'Mandarin Collar', es: 'Cuello Mao', zh: '宋代立领', promptEn: 'Change collar to Song mandarin stand collar', promptEs: 'Cambiar a cuello Mao Song', promptZh: '领型改成宋代极简立领' },
  { id: 'lapel', en: 'Peak Lapel', es: 'Solapa Pico', zh: '建筑驳领', promptEn: 'Change collar to tailored peak lapel', promptEs: 'Cambiar a solapa sastre', promptZh: '领型改成建筑雕塑大驳领' },
];

function summarizeWearingScene(design: FashionDesign, locale: Locale): {
  seasonLabel: string;
  sceneLabel: string;
} {
  const gsm = design.dna.fabrics[0]?.weightGsm ?? 220;
  const seasonLabel =
    locale === 'zh'
      ? design.dna.season || (gsm >= 300 ? '秋冬保暖层' : gsm <= 170 ? '春夏透气层' : '四季过渡层')
      : gsm >= 300
        ? pick(locale, { en: `Autumn / Winter · ${gsm}gsm`, es: `Otoño / Invierno · ${gsm}gsm`, zh: '' })
        : gsm <= 170
          ? pick(locale, { en: `Spring / Summer · ${gsm}gsm`, es: `Primavera / Verano · ${gsm}gsm`, zh: '' })
          : pick(locale, { en: `Trans-Seasonal · ${gsm}gsm`, es: `Entretiempo · ${gsm}gsm`, zh: '' });

  if (locale === 'zh' && design.dna.occasion) {
    return { seasonLabel, sceneLabel: design.dna.occasion };
  }

  const catSceneMap: Record<string, { en: string; es: string; zh: string }> = {
    trench: {
      en: 'Rainy city walks · Gallery evenings',
      es: 'Paseo urbano bajo lluvia · Galerías',
      zh: '夜间漫步 · 展览开幕',
    },
    coat: {
      en: 'Architectural winter commute · Studio visits',
      es: 'Invierno arquitectónico · Estudio',
      zh: '冬日通勤 · 看展穿搭',
    },
    blazer: {
      en: 'Sharp studio meetings · Wrinkle-free travel',
      es: 'Reuniones de estudio · Viaje sin arrugas',
      zh: '工作室会面 · 差旅无褶',
    },
    dress: {
      en: 'Evening opening · Sculptural movement',
      es: 'Velada editorial · Movimiento escultural',
      zh: '晚宴展览 · 流动廓形',
    },
    shirt: {
      en: 'Coastal daylight · Relaxed studio layering',
      es: 'Luz costera · Capas relajadas',
      zh: '海风日光 · 松弛叠穿',
    },
    jacket: {
      en: 'Urban transit · Weatherproof modularity',
      es: 'Tránsito urbano · Modularidad',
      zh: '都市机能 · 全天候防护',
    },
  };
  const sceneLabel = pick(
    locale,
    catSceneMap[design.dna.category] ?? {
      en: 'Everyday editorial wear · Easy layering',
      es: 'Uso diario editorial · Capas versátiles',
      zh: '日常实穿 · 多场景叠搭',
    },
  );
  return { seasonLabel, sceneLabel };
}

export interface StudioWorkbenchProps {
  feedLooks: FashionDesign[];
  activeLook: FashionDesign;
  isInCreationSession: boolean;
  activeVersionNum?: number | null;
  sourceBeforeRemix: FashionDesign | null;
  isGenerating: boolean;
  config: BYOKConfig;
  fitProfile: UserFitProfile;
  likedIds: Set<string>;
  locale: Locale;
  backdrop: StudioBackdrop;
  authorHandle: string;
  initialCanvasMode?: 'photo' | 'flat' | 'compare';
  studioHookNonce?: {
    nonce: number;
    mode: 'inspect' | 'compare' | 'fit' | 'dxf' | 'drag-card';
  } | null;
  onBackToExplore: () => void;
  onOpenLook: (look: FashionDesign) => void;
  onUpdateFitProfile: (next: UserFitProfile) => void;
  onSpeakEdit: (utterance: string, baseLook: FashionDesign, isFreshBlank?: boolean) => Promise<void>;
  onSelectDraftVersion: (versionNum: number) => void;
  onAttachImageToActive: (dataUrl: string) => void;
  onToggleLike: (design: FashionDesign) => void;
  onOpenPoster: (design: FashionDesign) => void;
  onRequestPublish: (design: FashionDesign) => void;
  onRequestBespoke: (design: FashionDesign, fit: FitEvaluationResult) => void;
  onCopyShareLink: (design: FashionDesign) => void;
  onOpenAgentDrawer: () => void;
  onOpenAiImportModal: () => void;
  onOpenProtocolHub: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onOpenQuickLaunch?: (tab?: QuickstartTab, lookSlug?: string) => void;
  onOpenDesignerCard: (handle: string, openStoreKit?: boolean) => void;
  onNotify: (msg: string) => void;
}

export const StudioWorkbench: React.FC<StudioWorkbenchProps> = ({
  feedLooks,
  activeLook,
  isInCreationSession,
  activeVersionNum,
  sourceBeforeRemix,
  isGenerating,
  config,
  fitProfile,
  likedIds,
  locale,
  backdrop,
  authorHandle,
  initialCanvasMode = 'photo',
  studioHookNonce,
  onBackToExplore,
  onOpenLook,
  onUpdateFitProfile,
  onSpeakEdit,
  onSelectDraftVersion,
  onAttachImageToActive,
  onToggleLike,
  onOpenPoster,
  onRequestPublish,
  onRequestBespoke,
  onCopyShareLink,
  onOpenAgentDrawer,
  onOpenAiImportModal,
  onOpenProtocolHub,
  onOpenSupportModal,
  onOpenQuickLaunch,
  onOpenDesignerCard,
  onNotify,
}) => {
  const [canvasMode, setCanvasMode] = useState<'photo' | 'flat' | 'compare'>(initialCanvasMode);
  const [photoSlot, setPhotoSlot] = useState<'front' | 'back' | 'detail'>('front');
  const [flatView, setFlatView] = useState<'front' | 'back'>('front');
  const [activeZone, setActiveZone] = useState<AnatomyZoneId | null>(null);
  const [holdingOriginal, setHoldingOriginal] = useState(false);
  const [fitExpanded, setFitExpanded] = useState(false);
  const [outfitExpanded, setOutfitExpanded] = useState(false);
  const [critiqueExpanded, setCritiqueExpanded] = useState(false);
  const [communityExpanded, setCommunityExpanded] = useState(false);
  const [promptModelTab, setPromptModelTab] = useState<'mj' | 'gpt' | 'cn'>('mj');
  const [comments, setComments] = useState<InspirationComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [outfitId, setOutfitId] = useState<'gallery' | 'evening' | 'travel'>('gallery');
  const [inputText, setInputText] = useState('');
  const [renderingAiPhoto, setRenderingAiPhoto] = useState(false);
  const [exportingCompare, setExportingCompare] = useState(false);
  const [aiRenderMsg, setAiRenderMsg] = useState<string | null>(null);

  const [compareOpen, setCompareOpen] = useState(false);
  const [cutSheetOpen, setCutSheetOpen] = useState(false);
  const [shareKitOpen, setShareKitOpen] = useState(false);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [dragCardOpen, setDragCardOpen] = useState(false);
  const [vtonOpen, setVtonOpen] = useState(false);
  const [microBatchOpen, setMicroBatchOpen] = useState(false);
  const [playbookState, setPlaybookState] = useState<{
    design: FashionDesign;
    customVisualPrompt?: string;
    variantLabel?: string;
    previewImageUrl?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const studioStageRef = useRef<HTMLDivElement | null>(null);
  const [stageScrolledPastOnMobile, setStageScrolledPastOnMobile] = useState(false);
  const voiceAudio = useVoicePlayback();
  const voice = useVoiceInput({
    locale,
    onTranscriptUpdate: (txt) => setInputText(txt),
  });

  useEffect(() => {
    setCanvasMode(initialCanvasMode);
  }, [initialCanvasMode]);

  useEffect(() => {
    setPhotoSlot('front');
    setActiveZone(null);
  }, [activeLook.id]);

  useEffect(() => {
    if (!studioHookNonce || studioHookNonce.nonce <= 0) return;
    if (studioHookNonce.mode === 'compare') {
      setCanvasMode('compare');
      setActiveZone(null);
    } else if (studioHookNonce.mode === 'fit') {
      setCanvasMode('photo');
      setFitExpanded(true);
    } else if (studioHookNonce.mode === 'drag-card') {
      setCanvasMode('photo');
      setFitExpanded(true);
      setDragCardOpen(true);
    } else if (studioHookNonce.mode === 'dxf') {
      setCanvasMode('photo');
      setCutSheetOpen(true);
    } else if (studioHookNonce.mode === 'inspect') {
      setCanvasMode('photo');
      setActiveZone('collar');
    }
  }, [studioHookNonce]);

  const displayedLook = holdingOriginal && sourceBeforeRemix ? sourceBeforeRemix : activeLook;
  const visual = useMemo(() => resolveArtDirectionVisual(displayedLook), [displayedLook]);
  const fit = useMemo(
    () => evaluateGarmentFit(displayedLook, fitProfile, locale),
    [displayedLook, fitProfile, locale],
  );
  const stageMat = useMemo(
    () => computeGarmentStageMat(displayedLook.dna.palette[0]?.hex, backdrop),
    [displayedLook, backdrop],
  );

  // Clipboard paste image support inside studio
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              onAttachImageToActive(reader.result);
              setAiRenderMsg(null);
            }
          };
          reader.readAsDataURL(blob);
          e.preventDefault();
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onAttachImageToActive]);

  const [critiqueReport, setCritiqueReport] = useState<DesignCritiqueReport | null>(null);
  useEffect(() => {
    if (!critiqueExpanded) {
      setCritiqueReport(null);
      return;
    }
    let active = true;
    void import('../engine/designCritiqueEngine').then(({ buildDesignCritiqueReport }) => {
      if (active) {
        setCritiqueReport(buildDesignCritiqueReport(displayedLook, fitProfile, locale));
      }
    });
    return () => {
      active = false;
    };
  }, [critiqueExpanded, displayedLook, fitProfile, locale]);

  useEffect(() => {
    const slug = activeLook.slug;
    if (!slug) {
      setComments([]);
      return;
    }
    setComments([]);
    return subscribeDesignComments(slug, (rows) => {
      setComments(rows);
    });
  }, [activeLook.slug]);

  const [anatomyPins, setAnatomyPins] = useState<GarmentAnatomyPin[]>([]);
  useEffect(() => {
    let active = true;
    void import('../engine/garmentHotspots').then(({ getGarmentAnatomyPins }) => {
      if (active) {
        setAnatomyPins(getGarmentAnatomyPins(displayedLook, fitProfile, fit, locale));
      }
    });
    return () => {
      active = false;
    };
  }, [displayedLook, fitProfile, fit, locale]);

  const [outfits, setOutfits] = useState<CuratedOutfitFormula[]>([]);
  useEffect(() => {
    if (!outfitExpanded) {
      setOutfits([]);
      return;
    }
    let active = true;
    void import('../engine/outfitComposer').then(({ composeCompleteOutfits }) => {
      if (active) {
        setOutfits(composeCompleteOutfits(displayedLook, fitProfile, fit, locale));
      }
    });
    return () => {
      active = false;
    };
  }, [outfitExpanded, displayedLook, fitProfile, fit, locale]);

  useEffect(() => {
    const el = studioStageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setStageScrolledPastOnMobile(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0.18 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [activeLook.id]);

  const handlePostCommunityNote = async (presetNote?: string) => {
    const slug = activeLook.slug;
    const text = (presetNote ?? commentText).trim();
    if (!text) return;
    setPostingComment(true);
    try {
      const cleanAuthor = authorHandle.startsWith('@') ? authorHandle : `@${authorHandle}`;
      if (slug) {
        const ok = await postDesignComment(slug, cleanAuthor, text);
        if (!ok) {
          setComments((prev) => [
            ...prev,
            {
              id: `local-${Date.now()}`,
              designSlug: slug,
              authorHandle: cleanAuthor,
              body: text,
              createdAt: Date.now(),
            },
          ]);
        }
      } else {
        setComments((prev) => [
          ...prev,
          {
            id: `local-${Date.now()}`,
            designSlug: activeLook.id || 'draft',
            authorHandle: cleanAuthor,
            body: text,
            createdAt: Date.now(),
          },
        ]);
      }
      if (!presetNote) setCommentText('');
      onNotify(
        pick(locale, {
          en: 'Design note shared with the community!',
          es: '¡Nota de diseño compartida con la comunidad!',
          zh: '你的设计想法已发布到社区讨论区！',
        }),
      );
    } finally {
      setPostingComment(false);
    }
  };

  const handleExportBeforeAfter = async () => {
    if (!sourceBeforeRemix || exportingCompare) return;
    setExportingCompare(true);
    try {
      const verNum =
        activeVersionNum ??
        activeLook.versions[activeLook.versions.length - 1]?.version ??
        2;
      const { renderIterationComparisonCard } = await import('../engine/posterRenderer');
      const pngUrl = await renderIterationComparisonCard(
        sourceBeforeRemix,
        displayedLook,
        verNum,
        locale,
      );
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${displayedLook.slug || displayedLook.id}-v1-to-v${verNum}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify(
        pick(locale, {
          en: `Before → After card (v1 → v${verNum}) saved!`,
          es: `Tarjeta Antes → Después (v1 → v${verNum}) guardada.`,
          zh: `对比图（v1 原版 → v${verNum}）已保存到本地！`,
        }),
      );
    } finally {
      setExportingCompare(false);
    }
  };

  const handleCopyVisualPrompt = async () => {
    const promptText = [
      `Redesign this garment (${getLocalizedTitle(displayedLook, locale)}):`,
      `Changes: ${displayedLook.voiceQuote}`,
      `Visual Prompt: ${displayedLook.dna.imagePrompt}`,
      `Primary Color: ${displayedLook.dna.palette[0]?.nameEn || ''} (${displayedLook.dna.palette[0]?.hex || ''})`,
      `Fabric: ${displayedLook.dna.fabrics[0]?.nameEn || displayedLook.dna.primaryTexture} (${displayedLook.dna.fabrics[0]?.weightGsm || 220}gsm)`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(promptText);
      onNotify(
        pick(locale, {
          en: 'AI render prompt copied — generate in your AI and press ⌘V here to compare!',
          es: 'Prompt copiado: genera la imagen en tu IA y pulsa ⌘V aquí para comparar.',
          zh: '生图提示词已复制——用你的 AI 生成后，直接按 ⌘V 粘贴回来对比！',
        }),
      );
    } catch {
      // ignore
    }
  };

  const handleApplyChange = async (override?: string, isFreshBlank = false) => {
    const clean = (override ?? inputText).trim();
    if (!clean || isGenerating) return;
    if (voice.isListening) voice.stopListening();
    setInputText('');
    setVoiceSheetOpen(false);
    setAiRenderMsg(null);

    if (!isFreshBlank) {
      const parsedFit = extractFitProfileFromUtterance(clean);
      if (parsedFit.isFitQuestion) {
        const nextProfile: UserFitProfile = { ...fitProfile, ...parsedFit.updates };
        onUpdateFitProfile(nextProfile);
        setFitExpanded(true);
        onNotify(
          pick(locale, {
            en: `Fit updated for ${nextProfile.unit === 'ft' ? cmToFeetInches(nextProfile.heightCm) : `${nextProfile.heightCm} cm`}`,
            es: `Ajuste actualizado para ${nextProfile.heightCm} cm`,
            zh: `已按 ${nextProfile.heightCm} cm 更新你的身形试穿参考`,
          }),
        );
        return;
      }
    }

    await onSpeakEdit(clean, activeLook, isFreshBlank);
  };

  const handleByokPhotoRender = async () => {
    if (renderingAiPhoto) return;
    if (config.provider === 'local' || !config.apiKey.trim()) {
      onOpenAgentDrawer();
      return;
    }
    setRenderingAiPhoto(true);
    setAiRenderMsg(null);
    try {
      const { generateByokEditorialImage } = await import('../engine/byokClient');
      const renderedUrl = await generateByokEditorialImage(activeLook.dna.imagePrompt, config, locale);
      if (renderedUrl) {
        onAttachImageToActive(renderedUrl);
      } else {
        setAiRenderMsg(
          pick(locale, {
            en: 'Connect your AI key or press ⌘V to paste a render.',
            es: 'Conecta tu IA o pulsa ⌘V para pegar una imagen.',
            zh: '当前未检测到生图接口，可连接个人 AI 或按 ⌘V 直接贴入参考图。',
          }),
        );
      }
    } catch (err) {
      setAiRenderMsg(err instanceof Error ? err.message : 'Render failed');
    } finally {
      setRenderingAiPhoto(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAttachImageToActive(reader.result);
        setAiRenderMsg(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const heightLabel =
    fitProfile.unit === 'ft' ? cmToFeetInches(fitProfile.heightCm) : `${fitProfile.heightCm} cm`;
  const liked = likedIds.has(activeLook.slug || activeLook.id);
  const localizedTitle = getLocalizedTitle(displayedLook, locale);
  const localizedQuote = getLocalizedVoiceQuote(displayedLook, locale);
  const cleanHandle = displayedLook.authorHandle.replace(/^@/, '').toLowerCase();

  const resolvedActiveVer =
    activeVersionNum ?? activeLook.versions[activeLook.versions.length - 1]?.version ?? 1;
  const activeVersionObj = activeLook.versions.find((v) => v.version === resolvedActiveVer);
  const activeHumanPrompt = activeVersionObj?.promptQuote || activeLook.voiceQuote || localizedQuote;
  const garmentDiffs =
    isInCreationSession && sourceBeforeRemix
      ? computeGarmentDiff(sourceBeforeRemix.dna, displayedLook.dna, locale)
      : [];
  const activeOutfit = outfits.find((o) => o.id === outfitId) ?? outfits[0];

  const zoneShortLabels: Record<AnatomyZoneId, string> = {
    collar: pick(locale, { en: 'Collar', es: 'Cuello', zh: '领型' }),
    fabric: pick(locale, { en: 'Fabric', es: 'Tejido', zh: '面料' }),
    silhouette: pick(locale, { en: 'Cut', es: 'Corte', zh: '廓形' }),
    hem: pick(locale, { en: 'Length', es: 'Largo', zh: '衣长' }),
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-10 pt-4 sm:pt-5 pb-28 sm:pb-24 space-y-5 sm:space-y-6 animate-page-enter">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      {stageScrolledPastOnMobile && (
        <div className="lg:hidden sticky top-[60px] md:top-[68px] z-30 -mx-2 px-3 py-2 rounded-2xl floating-island flex items-center justify-between gap-2.5 animate-page-enter">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-11 rounded-lg overflow-hidden ft-wash shrink-0 ring-1 ring-black/10 relative">
              <GarmentImage
                src={visual.thumbnailUrl}
                fallbackSrc={visual.imageUrl}
                alt={localizedTitle}
                label={localizedTitle}
                primaryHex={displayedLook.dna.palette[0]?.hex}
                secondaryHex={displayedLook.dna.palette[1]?.hex}
                cssFilter={visual.cssFilter}
                className="w-full h-full object-cover object-top"
              />
              {visual.tintOpacity > 0 && (
                <div
                  className="absolute inset-0 pointer-events-none mix-blend-soft-light"
                  style={{ backgroundColor: visual.tintColor, opacity: visual.tintOpacity }}
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                {isInCreationSession ? `v${resolvedActiveVer} · ` : ''}
                {localizedTitle}
              </p>
              <p className="text-[10.5px] font-mono-tech ft-muted truncate">
                {displayedLook.dna.primaryTexture} · {heightLabel} {fit.recommendedSize} ({fit.confidenceScore}%)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              studioStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="px-2.5 py-1.5 rounded-full ft-pill-active text-[11px] font-medium shrink-0 cursor-pointer"
          >
            {pick(locale, { en: 'Stage ↑', es: 'Foto ↑', zh: '看大图 ↑' })}
          </button>
        </div>
      )}

      {/* Top Clean Breadcrumb Bar + Quick Prev/Next Browse */}
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              voiceAudio.stop();
              onBackToExplore();
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-[13px] font-medium ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">
              {pick(locale, { en: 'Back to Explore', es: 'Volver', zh: '返回探索画册' })}
            </span>
            <span className="sm:hidden">
              {pick(locale, { en: 'Back', es: 'Volver', zh: '返回' })}
            </span>
          </button>

          {!isInCreationSession && feedLooks.length > 1 && (() => {
            const curIdx = feedLooks.findIndex((l) => l.id === activeLook.id);
            if (curIdx < 0) return null;
            const prevLook = feedLooks[(curIdx - 1 + feedLooks.length) % feedLooks.length];
            const nextLook = feedLooks[(curIdx + 1) % feedLooks.length];
            return (
              <div className="inline-flex items-center gap-1 pl-2 sm:pl-3 border-l border-[var(--whisper-line)] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    voiceAudio.stop();
                    onOpenLook(prevLook);
                  }}
                  className="w-7 h-7 rounded-full ft-pill flex items-center justify-center cursor-pointer"
                  aria-label="Previous piece"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-1 sm:px-1.5 text-[11px] font-medium ft-muted tabular-nums">
                  {String(curIdx + 1).padStart(2, '0')}/{String(feedLooks.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    voiceAudio.stop();
                    onOpenLook(nextLook);
                  }}
                  className="w-7 h-7 rounded-full ft-pill flex items-center justify-center cursor-pointer"
                  aria-label="Next piece"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })()}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleLike(activeLook)}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              liked ? 'bg-[var(--signal-vermilion)] text-white' : 'ft-pill'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            <span>
              {liked
                ? pick(locale, { en: 'Saved', es: 'Guardado', zh: '已收藏' })
                : pick(locale, { en: 'Save', es: 'Guardar', zh: '收藏' })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShareKitOpen(true)}
            className="px-2.5 sm:px-3.5 py-1.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{pick(locale, { en: 'Share', es: 'Compartir', zh: '分享' })}</span>
          </button>
        </div>
      </div>

      {/* 1-CLICK GUIDED PIPELINE BAR (Ring-safe gutter, bespoke atelier icons) */}
      <div className="ft-scroll-strip flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() =>
            setPlaybookState({
              design: displayedLook,
              customVisualPrompt: displayedLook.dna.imagePrompt,
              variantLabel: localizedTitle,
              previewImageUrl: visual.imageUrl || undefined,
            })
          }
          className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isInCreationSession ? 'ft-pill-active' : 'ft-card'
          }`}
        >
          <span className="font-mono-tech text-[10.5px] text-[var(--signal-vermilion)]">01</span>
          <span>
            {pick(locale, {
              en: isInCreationSession ? 'AI Recipe ✓' : 'AI Recipe',
              es: isInCreationSession ? 'Receta IA ✓' : 'Receta IA',
              zh: isInCreationSession ? 'AI 配方 ✓' : 'AI 配方',
            })}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDragCardOpen(true)}
          className="px-3.5 py-1.5 rounded-full ft-card text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--signal-sage)] transition-colors"
        >
          <TailorRuleIcon className="w-3.5 h-3.5 text-[var(--signal-sage)] shrink-0" />
          <span>
            {pick(locale, {
              en: '158/175cm Fit',
              es: 'Ajuste 158/175cm',
              zh: '身高测码卡',
            })}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCutSheetOpen(true)}
          className="px-3.5 py-1.5 rounded-full ft-card text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--ink)] transition-colors"
        >
          <PatternBlockIcon className="w-3.5 h-3.5 shrink-0" />
          <span>
            {pick(locale, {
              en: '.DXF & Sample',
              es: '.DXF y Taller',
              zh: '纸样与样衣',
            })}
          </span>
        </button>

        {onOpenQuickLaunch && (
          <button
            type="button"
            onClick={() =>
              onOpenQuickLaunch('preview', activeLook.slug || 'ft-001-rain-night-trench')
            }
            className="px-3.5 py-1.5 rounded-full ft-btn-primary text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <WovenLabelIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              {pick(locale, {
                en: 'Card & Deploy →',
                es: 'Tarjeta y Deploy →',
                zh: '名片与部署 →',
              })}
            </span>
          </button>
        )}
      </div>

      {/* Main Clean 2-Column Design & Iteration Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-start">
        {/* LEFT: Pure 3:4 Visual Garment Stage with Garment-Aware Museum Matting */}
        <div ref={studioStageRef} className="lg:col-span-5 lg:sticky lg:top-24 space-y-2.5 scroll-mt-16">
          <div
            className="p-2 sm:p-2.5 rounded-[16px] transition-colors duration-300"
            style={{
              backgroundColor: stageMat.matBg,
              boxShadow: `0 0 0 1px ${stageMat.matBorder}`,
            }}
          >
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (!file || !file.type.startsWith('image/')) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    onAttachImageToActive(reader.result);
                    setAiRenderMsg(null);
                  }
                };
                reader.readAsDataURL(file);
              }}
              className="relative aspect-[3/4] rounded-[10px] overflow-hidden ft-wash shadow-[0_22px_54px_-28px_rgba(17,17,17,0.22)]"
            >
              {canvasMode === 'compare' && sourceBeforeRemix ? (
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center bg-[#FAF9F7]">
                      <Loader2 className="w-5 h-5 animate-spin text-[#8A867E]" />
                    </div>
                  }
                >
                  <BeforeAfterSlider
                    originalLook={sourceBeforeRemix}
                    currentLook={displayedLook}
                    versionNum={resolvedActiveVer}
                    locale={locale}
                  />
                </Suspense>
              ) : canvasMode === 'photo' ? (
                <>
                  <GarmentImage
                    key={`${photoSlot}-${visual.imageUrl}-${displayedLook.versions.length}`}
                    src={
                      photoSlot === 'back' && displayedLook.backImageUrl
                        ? displayedLook.backImageUrl
                        : photoSlot === 'detail' && displayedLook.detailImageUrl
                          ? displayedLook.detailImageUrl
                          : visual.imageUrl
                    }
                    alt={localizedTitle}
                    label={localizedTitle}
                    primaryHex={displayedLook.dna.palette[0]?.hex}
                    secondaryHex={displayedLook.dna.palette[1]?.hex}
                    cssFilter={photoSlot === 'front' ? visual.cssFilter : undefined}
                    eager={true}
                    className="w-full h-full object-cover object-top transition-all duration-500"
                  />

                  {(displayedLook.backImageUrl || displayedLook.detailImageUrl) && (
                    <div
                      className={`absolute ${
                        isInCreationSession && garmentDiffs.length > 0 && !holdingOriginal
                          ? 'top-11'
                          : 'top-3'
                      } right-3 z-20 inline-flex items-center p-0.5 rounded-full bg-[#111111]/82 backdrop-blur-md text-[10.5px] text-white/85 shadow-md`}
                    >
                      <button
                        type="button"
                        onClick={() => setPhotoSlot('front')}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          photoSlot === 'front' ? 'bg-white text-[#111111] font-medium' : ''
                        }`}
                      >
                        {pick(locale, { en: 'Front', es: 'Frente', zh: '正面' })}
                      </button>
                      {displayedLook.backImageUrl && (
                        <button
                          type="button"
                          onClick={() => setPhotoSlot('back')}
                          className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                            photoSlot === 'back' ? 'bg-white text-[#111111] font-medium' : ''
                          }`}
                        >
                          {pick(locale, { en: 'Back', es: 'Espalda', zh: '背面' })}
                        </button>
                      )}
                      {displayedLook.detailImageUrl && (
                        <button
                          type="button"
                          onClick={() => setPhotoSlot('detail')}
                          className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                            photoSlot === 'detail' ? 'bg-white text-[#111111] font-medium' : ''
                          }`}
                        >
                          {pick(locale, { en: 'Macro', es: 'Macro', zh: '微距' })}
                        </button>
                      )}
                    </div>
                  )}

                  {visual.tintOpacity > 0 && (
                    <div
                      className="absolute inset-0 pointer-events-none mix-blend-soft-light transition-all duration-500"
                      style={{
                        backgroundColor: visual.tintColor,
                        opacity: Math.min(0.42, visual.tintOpacity + (isInCreationSession ? 0.12 : 0)),
                      }}
                    />
                  )}

                  {isInCreationSession && garmentDiffs.length > 0 && !holdingOriginal && (
                    <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111111]/82 backdrop-blur-md text-white text-[11px] font-medium shadow-sm max-w-[78%] truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-white/50 shrink-0"
                          style={{ backgroundColor: displayedLook.dna.palette[0]?.hex || '#B54332' }}
                        />
                        <span className="truncate">
                          {pick(locale, {
                            en: `v${resolvedActiveVer} Preview · ${garmentDiffs[0]?.after ?? ''}`,
                            es: `v${resolvedActiveVer} Vista · ${garmentDiffs[0]?.after ?? ''}`,
                            zh: `v${resolvedActiveVer} 预览 · ${garmentDiffs[0]?.after ?? ''}`,
                          })}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCanvasMode('flat')}
                        className="pointer-events-auto px-2.5 py-1 rounded-full bg-white/92 hover:bg-white text-[#111111] text-[10.5px] font-medium shadow-sm transition-colors cursor-pointer shrink-0"
                      >
                        {pick(locale, { en: 'View Sketch →', es: 'Ver Boceto →', zh: '看新版线稿 →' })}
                      </button>
                    </div>
                  )}

                  {!isGenerating &&
                    anatomyPins.map((pin) => {
                      const selected = activeZone === pin.id;
                      return (
                        <button
                          key={pin.id}
                          type="button"
                          onClick={() => setActiveZone((cur) => (cur === pin.id ? null : pin.id))}
                          style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-2.5 py-1 rounded-full text-[10.5px] font-medium inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(17,17,17,0.22)] transition-all cursor-pointer ${
                            selected
                              ? 'bg-[#B54332] text-white scale-105'
                              : 'bg-white/92 backdrop-blur-md text-[#111111] hover:bg-[#111111] hover:text-white'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              selected ? 'bg-white' : 'bg-[#B54332]'
                            }`}
                          />
                          <span>{zoneShortLabels[pin.id]}</span>
                        </button>
                      );
                    })}
                </>
              ) : (
                <div className="w-full h-full bg-[#FAF9F7] px-5 pt-4 pb-14 flex flex-col items-center justify-between">
                  <div className="w-full flex items-center justify-between text-[11px] text-[#6B6860]">
                    <span>{pick(locale, { en: 'Flat Sketch', es: 'Boceto Plano', zh: '平面款式图' })}</span>
                    <div className="inline-flex rounded-full bg-[#F3F1ED] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setFlatView('front')}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          flatView === 'front' ? 'bg-white text-[#111111] font-medium shadow-xs' : 'text-[#6B6860]'
                        }`}
                      >
                        {pick(locale, { en: 'Front', es: 'Frente', zh: '前片' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlatView('back')}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          flatView === 'back' ? 'bg-white text-[#111111] font-medium shadow-xs' : 'text-[#6B6860]'
                        }`}
                      >
                        {pick(locale, { en: 'Back', es: 'Espalda', zh: '后片' })}
                      </button>
                    </div>
                  </div>
                  <div className="w-full flex-1 flex items-center justify-center overflow-hidden py-1">
                    <Suspense fallback={<Loader2 className="w-5 h-5 animate-spin text-[#8A867E]" />}>
                      <GarmentIllustration dna={displayedLook.dna} view={flatView} />
                    </Suspense>
                  </div>
                </div>
              )}

              {isGenerating && (
                <div className="absolute inset-0 z-30 bg-[#111111]/45 backdrop-blur-sm flex flex-col items-center justify-center gap-2.5">
                  <Loader2 className="w-6 h-6 animate-spin text-white" />
                  <span className="text-sm font-medium text-white">
                    {pick(locale, {
                      en: 'Updating your design…',
                      es: 'Actualizando diseño…',
                      zh: '正在迭代你的新版本…',
                    })}
                  </span>
                </div>
              )}

              <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
                <div className="inline-flex items-center p-0.5 rounded-full bg-[#111111]/78 backdrop-blur-md text-[11px] text-white/85">
                  <button
                    type="button"
                    onClick={() => setCanvasMode('photo')}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                      canvasMode === 'photo' ? 'bg-white text-[#111111] font-medium' : 'hover:text-white'
                    }`}
                  >
                    {pick(locale, { en: 'Photo', es: 'Foto', zh: '实拍' })}
                  </button>
                  <button
                    type="button"
                    onMouseEnter={() => {
                      void import('./GarmentIllustration');
                    }}
                    onClick={() => setCanvasMode('flat')}
                    className={`px-3 py-1 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      canvasMode === 'flat' ? 'bg-white text-[#111111] font-medium' : 'hover:text-white'
                    }`}
                  >
                    <span>{pick(locale, { en: 'Flat Sketch', es: 'Boceto', zh: '平面图' })}</span>
                    {isInCreationSession && garmentDiffs.length > 0 && canvasMode !== 'flat' && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#E06D58]"
                        title="Updated technical sketch ready"
                      />
                    )}
                  </button>
                  {sourceBeforeRemix && (
                    <button
                      type="button"
                      onMouseEnter={() => {
                        void import('./BeforeAfterSlider');
                      }}
                      onClick={() => setCanvasMode('compare')}
                      className={`px-3 py-1 rounded-full inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        canvasMode === 'compare' ? 'bg-white text-[#111111] font-medium' : 'hover:text-white'
                      }`}
                    >
                      <Columns2 className="w-3 h-3" />
                      <span>{pick(locale, { en: 'Before / After', es: 'Comparar', zh: '滑动对比' })}</span>
                    </button>
                  )}
                </div>

                {sourceBeforeRemix && canvasMode !== 'compare' && (
                  <button
                    type="button"
                    onMouseDown={() => setHoldingOriginal(true)}
                    onMouseUp={() => setHoldingOriginal(false)}
                    onMouseLeave={() => setHoldingOriginal(false)}
                    onTouchStart={() => setHoldingOriginal(true)}
                    onTouchEnd={() => setHoldingOriginal(false)}
                    className="px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md text-[11px] font-medium text-[#111111] inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {pick(locale, { en: 'Hold Original', es: 'Ver Original', zh: '按住看原版' })}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <p className="text-[11px] ft-muted px-1 flex items-center justify-between">
            <span>{locale === 'zh' ? stageMat.matCaptionZh : stageMat.matCaptionEn}</span>
            <span>{displayedLook.dna.palette[0]?.hex}</span>
          </p>
        </div>

        {/* RIGHT: Crystal-Clear 3-Step Visual Redesign & Iteration Flow */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onOpenDesignerCard(cleanHandle)}
              className="inline-flex items-center gap-1 text-xs font-medium ft-secondary hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <span>{displayedLook.authorHandle}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] leading-tight">
              {localizedTitle}
            </h1>

            <div className="flex items-start justify-between gap-3">
              <p className="text-[14px] ft-secondary leading-relaxed">
                “{isInCreationSession ? activeHumanPrompt : localizedQuote}”
              </p>
              <button
                type="button"
                onClick={() => voiceAudio.speak(displayedLook.id, localizedQuote, locale)}
                className="w-8 h-8 rounded-full ft-pill flex items-center justify-center shrink-0 cursor-pointer"
                title={pick(locale, { en: 'Listen to note', es: 'Escuchar', zh: '听设计语音' })}
                aria-label="Listen to designer note"
              >
                {voiceAudio.speakingId === displayedLook.id ? (
                  <VolumeX className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {(() => {
              const wearingStory = summarizeWearingScene(displayedLook, locale);
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] ft-muted">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full ft-wash">
                      {wearingStory.seasonLabel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full ft-wash truncate max-w-[300px]">
                      {wearingStory.sceneLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDesignerCard(cleanHandle, true)}
                    className="inline-flex items-center gap-1.5 text-[var(--signal-vermilion)] hover:underline font-medium cursor-pointer"
                  >
                    <WovenLabelIcon className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, {
                        en: 'Studio Card →',
                        es: 'Tarjeta →',
                        zh: '工作室名片 →',
                      })}
                    </span>
                  </button>
                </div>
              );
            })()}
          </div>

          {/* STEP 1: SEE THE DESIGN POINTS */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] ft-muted">
              {pick(locale, {
                en: '1 · Design Points',
                es: '1 · Puntos de Diseño',
                zh: '1 · 设计点拆解',
              })}
            </h2>

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {anatomyPins.map((pin) => {
                const selected = activeZone === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setActiveZone((cur) => (cur === pin.id ? null : pin.id))}
                    className={`text-left p-2.5 sm:p-3.5 rounded-2xl ft-press cursor-pointer space-y-1 min-w-0 ${
                      selected ? 'ft-pill-active' : 'ft-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10.5px] sm:text-[11px] font-medium text-[var(--signal-vermilion)] truncate">
                        {pin.title}
                      </span>
                      <span className="text-[10px] sm:text-[10.5px] ft-muted shrink-0">
                        {selected
                          ? pick(locale, { en: 'Editing', es: 'Editando', zh: '调整中' })
                          : pick(locale, { en: 'Change', es: 'Cambiar', zh: '修改' })}
                      </span>
                    </div>
                    <p className="text-[12px] sm:text-[13px] font-medium leading-snug line-clamp-1 sm:line-clamp-none">
                      {pin.specSummary}
                    </p>
                    <p className="text-[11px] sm:text-[11.5px] leading-snug line-clamp-1 ft-secondary">
                      {pin.detailNote}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeZone && (
              <div className="rounded-2xl ft-wash p-3.5 flex flex-wrap items-center gap-2 animate-page-enter">
                <span className="text-xs font-medium mr-1">
                  {pick(locale, {
                    en: `Quick change for ${zoneShortLabels[activeZone]}:`,
                    es: `Cambio rápido (${zoneShortLabels[activeZone]}):`,
                    zh: `快速调整「${zoneShortLabels[activeZone]}」：`,
                  })}
                </span>
                {anatomyPins
                  .find((p) => p.id === activeZone)
                  ?.actions.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      onClick={() => void handleApplyChange(act.prompt, false)}
                      className="px-3.5 py-1.5 rounded-full ft-pill-active text-xs font-medium cursor-pointer"
                    >
                      {act.label}
                    </button>
                  ))}
              </div>
            )}
          </section>

          {/* STEP 2: CHANGE & ITERATE */}
          <section className="rounded-3xl ft-card p-5 sm:p-6 space-y-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] ft-muted">
              {pick(locale, {
                en: '2 · Iterate',
                es: '2 · Iterar',
                zh: '2 · 改款与迭代',
              })}
            </h2>

            <div className="space-y-2.5 sm:space-y-3">
              <div className="flex sm:flex-wrap items-center gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible no-scrollbar">
                <span className="w-11 sm:w-14 text-xs ft-muted shrink-0">
                  {pick(locale, { en: 'Color', es: 'Color', zh: '颜色' })}
                </span>
                {COLOR_DYES.map((c) => {
                  const isCur = displayedLook.dna.palette[0]?.hex.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() =>
                        void handleApplyChange(
                          pick(locale, { en: c.promptEn, es: c.promptEs, zh: c.promptZh }),
                          false,
                        )
                      }
                      className={`px-2.5 sm:px-3 py-1 rounded-full text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        isCur ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full ring-1 ring-current/20 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{pick(locale, { en: c.en, es: c.es, zh: c.zh })}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex sm:flex-wrap items-center gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible no-scrollbar">
                <span className="w-11 sm:w-14 text-xs ft-muted shrink-0">
                  {pick(locale, { en: 'Fabric', es: 'Tejido', zh: '面料' })}
                </span>
                {QUICK_FABRICS.map((f) => {
                  const isCur = displayedLook.dna.primaryTexture === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        void handleApplyChange(
                          pick(locale, { en: f.promptEn, es: f.promptEs, zh: f.promptZh }),
                          false,
                        )
                      }
                      className={`px-2.5 sm:px-3 py-1 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                        isCur ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {pick(locale, { en: f.en, es: f.es, zh: f.zh })}
                    </button>
                  );
                })}
              </div>

              <div className="flex sm:flex-wrap items-center gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible no-scrollbar">
                <span className="w-11 sm:w-14 text-xs ft-muted shrink-0">
                  {pick(locale, { en: 'Detail', es: 'Detalle', zh: '版型' })}
                </span>
                {QUICK_LENGTH_CUT.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      void handleApplyChange(
                        pick(locale, { en: item.promptEn, es: item.promptEs, zh: item.promptZh }),
                        false,
                      )
                    }
                    className="px-2.5 sm:px-3 py-1 rounded-full ft-pill text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {pick(locale, { en: item.en, es: item.es, zh: item.zh })}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleApplyChange();
              }}
              className="flex items-center gap-2 rounded-full ft-wash p-1.5 pl-2 focus-within:ring-2 focus-within:ring-[var(--pill-active-ring)] transition-all"
            >
              <button
                type="button"
                onClick={() => {
                  setVoiceSheetOpen(true);
                  if (!voice.isListening && voice.isSupported) voice.startListening();
                }}
                className="w-9 h-9 rounded-full bg-[var(--signal-vermilion)] text-white flex items-center justify-center shrink-0 ft-press cursor-pointer"
                aria-label="Speak a design change"
              >
                <Mic className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={pick(locale, {
                  en: 'Or describe any change — e.g. “bone-white linen, shorten hem 5cm”',
                  es: 'O escribe un cambio — ej. «lino blanco, acortar 5cm»',
                  zh: '或直接说出你的改款想法——例如“换成月白水洗亚麻，衣长改短 5cm”',
                })}
                className="flex-1 bg-transparent px-1.5 text-[13px] placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isGenerating}
                className="px-4 py-2 rounded-full ft-btn-primary disabled:opacity-25 text-xs font-medium cursor-pointer shrink-0"
              >
                {pick(locale, { en: 'Apply', es: 'Aplicar', zh: '应用更改' })}
              </button>
            </form>

            {isInCreationSession && (
              <div className="pt-2 border-t border-[var(--whisper-line)] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium">
                    {pick(locale, {
                      en: `Versions (${activeLook.versions.length})`,
                      es: `Versiones (${activeLook.versions.length})`,
                      zh: `版本 (${activeLook.versions.length})`,
                    })}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeLook.versions.map((v) => {
                      const active = v.version === resolvedActiveVer;
                      const swatchHex = v.dna.palette[0]?.hex || '#111111';
                      const shortHint =
                        v.version === 1
                          ? pick(locale, { en: 'v1 Original', es: 'v1 Original', zh: 'v1 原版' })
                          : `v${v.version} · ${v.dna.primaryTexture}`;
                      return (
                        <button
                          key={v.version}
                          type="button"
                          onClick={() => onSelectDraftVersion(v.version)}
                          className={`px-3 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                            active ? 'ft-pill-active' : 'ft-pill'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full ring-1 ring-current/20 shrink-0"
                            style={{ backgroundColor: swatchHex }}
                          />
                          <span>{shortHint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {garmentDiffs.length > 0 && (
                  <div className="rounded-2xl ft-wash p-3.5 space-y-1.5">
                    <p className="text-[11px] font-medium text-[var(--signal-sage)]">
                      {pick(locale, {
                        en: `What changed in v${resolvedActiveVer}:`,
                        es: `Cambios en v${resolvedActiveVer}:`,
                        zh: `v${resolvedActiveVer} 相比原版的改动：`,
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {garmentDiffs.map((d) => (
                        <span
                          key={d.field}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ft-card text-[11.5px]"
                        >
                          <Check className="w-3 h-3 text-[var(--signal-sage)]" />
                          <span className="ft-muted">{d.fieldLabel}:</span>
                          <span className="font-medium">{d.after}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {aiRenderMsg && <p className="text-xs text-[var(--signal-vermilion)]">{aiRenderMsg}</p>}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onRequestPublish(activeLook)}
                    className="px-4 py-2.5 rounded-full ft-btn-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>
                      {pick(locale, { en: 'Publish My Version', es: 'Publicar Versión', zh: '发布我的改款' })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestBespoke(activeLook, fit)}
                    className="px-4 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    <span>
                      {pick(locale, {
                        en: 'Send Custom Request to Studio',
                        es: 'Enviar Pedido al Estudio',
                        zh: '发给工作室做定制',
                      })}
                    </span>
                  </button>

                  {sourceBeforeRemix && (
                    <button
                      type="button"
                      onClick={() => void handleExportBeforeAfter()}
                      disabled={exportingCompare}
                      className="px-3.5 py-2.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {exportingCompare ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                      )}
                      <span>
                        {pick(locale, {
                          en: 'Before → After PNG',
                          es: 'PNG Antes → Después',
                          zh: '导出前后对比图',
                        })}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyVisualPrompt()}
                    className="px-3.5 py-2.5 rounded-full ft-pill text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    <span>
                      {pick(locale, {
                        en: 'Copy Prompt for My AI',
                        es: 'Copiar Prompt IA',
                        zh: '复制生图指令给我的 AI',
                      })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleByokPhotoRender}
                    disabled={renderingAiPhoto}
                    className="px-3.5 py-2.5 rounded-full ft-pill text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {renderingAiPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    )}
                    <span>{pick(locale, { en: 'Render (My AI)', es: 'Render IA', zh: '我的 AI 出图' })}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2.5 rounded-full ft-pill text-xs inline-flex items-center gap-1 cursor-pointer"
                    title="Upload, drop, or paste reference photo (⌘V)"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>⌘V</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* STEP 3: SIMPLE FIT CHECK (Unrestricted 145–205 cm Height Domain) */}
          <section className="rounded-2xl ft-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-medium">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    fit.returnRisk === 'low'
                      ? 'bg-[var(--signal-sage)]'
                      : fit.returnRisk === 'moderate'
                        ? 'bg-[#C48A3A]'
                        : 'bg-[var(--signal-vermilion)]'
                  }`}
                />
                <span>
                  {pick(locale, {
                    en: `Fit on ${heightLabel}: Size ${fit.recommendedSize} · ${fit.hemZoneBuyerLabel} (${fit.confidenceScore}% match)`,
                    es: `Ajuste en ${heightLabel}: Talla ${fit.recommendedSize} · ${fit.hemZoneBuyerLabel}`,
                    zh: `${heightLabel} 实穿参考：建议 ${fit.recommendedSize} 码 · 衣摆约在${fit.hemZoneBuyerLabel}（${fit.confidenceScore}% 匹配）`,
                  })}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onMouseEnter={() => {
                    void import('./WillItDragModal');
                  }}
                  onClick={() => setDragCardOpen(true)}
                  className="px-2.5 py-1 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ruler className="w-3 h-3 text-[var(--signal-sage)]" />
                  <span>
                    {pick(locale, {
                      en: '158 vs 175cm Card',
                      es: '158 vs 175cm',
                      zh: '158 vs 175cm 拖地卡',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onMouseEnter={() => {
                    void import('./VirtualTryOnModal');
                  }}
                  onClick={() => setVtonOpen(true)}
                  className="px-2.5 py-1 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Shirt className="w-3 h-3 text-[var(--signal-vermilion)]" />
                  <span>
                    {pick(locale, {
                      en: 'Virtual Try-On',
                      es: 'Prueba Virtual',
                      zh: '虚拟试穿',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onMouseEnter={() => {
                    void import('./MicroBatchModal');
                  }}
                  onClick={() => setMicroBatchOpen(true)}
                  className="px-2.5 py-1 rounded-full ft-pill text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Users className="w-3 h-3 text-[var(--signal-sage)]" />
                  <span>
                    {pick(locale, {
                      en: 'Group-Bespoke Run',
                      es: 'Micro-Lote',
                      zh: '同身形拼单',
                    })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFitExpanded((v) => !v)}
                  className="text-xs font-medium text-[var(--signal-vermilion)] hover:underline cursor-pointer"
                >
                  {fitExpanded
                    ? pick(locale, { en: 'Hide', es: 'Ocultar', zh: '收起' })
                    : pick(locale, { en: 'Adjust my height', es: 'Cambiar altura', zh: '调整我的身高' })}
                </button>
              </div>
            </div>

            {fitExpanded && (
              <div className="space-y-3 pt-1 animate-page-enter">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs ft-secondary">
                    {pick(locale, {
                      en: `Height: ${heightLabel}`,
                      es: `Altura: ${heightLabel}`,
                      zh: `你的身高：${heightLabel}`,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateFitProfile({
                        ...fitProfile,
                        unit: fitProfile.unit === 'cm' ? 'ft' : 'cm',
                      })
                    }
                    className="px-2.5 py-0.5 rounded-full ft-pill text-[11px] cursor-pointer"
                  >
                    {fitProfile.unit === 'cm' ? 'cm → ft' : 'ft → cm'}
                  </button>
                </div>

                <input
                  type="range"
                  min={145}
                  max={205}
                  value={fitProfile.heightCm}
                  onChange={(e) =>
                    onUpdateFitProfile({ ...fitProfile, heightCm: Number(e.target.value) })
                  }
                  aria-label="Your height"
                  className="atelier-slider"
                />

                <div className="flex flex-wrap gap-1.5">
                  {BODY_BUILDS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => onUpdateFitProfile({ ...fitProfile, build: b })}
                      className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                        fitProfile.build === b ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {formatBuildLabel(b, locale)}
                    </button>
                  ))}
                </div>

                <p className="text-xs ft-secondary leading-relaxed">{fit.verdictSummary}</p>

                <div className="flex flex-wrap items-center gap-2">
                  {fit.autoTailorPrompt && (
                    <button
                      type="button"
                      onClick={() => void handleApplyChange(fit.autoTailorPrompt!, false)}
                      className="px-3.5 py-1.5 rounded-full ft-btn-primary text-xs font-medium cursor-pointer"
                    >
                      {fit.autoTailorLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRequestBespoke(displayedLook, fit)}
                    className="px-3.5 py-1.5 rounded-full ft-pill text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                    <span>
                      {pick(locale, {
                        en: 'Request Custom Alteration',
                        es: 'Solicitar Ajuste',
                        zh: '向工作室申请改衣长',
                      })}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {outfitExpanded && activeOutfit && (
            <section className="rounded-2xl ft-card p-5 space-y-3 animate-page-enter">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {outfits.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOutfitId(o.id)}
                      className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                        outfitId === o.id ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {o.title}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setOutfitExpanded(false)}
                  className="text-xs ft-muted hover:text-[var(--ink)] cursor-pointer"
                >
                  {pick(locale, { en: 'Close', es: 'Cerrar', zh: '收起' })}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeOutfit.companions.map((c) => (
                  <div key={c.slot} className="rounded-xl ft-wash p-3 flex items-start gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full mt-0.5 shrink-0 ring-1 ring-current/20"
                      style={{ backgroundColor: c.colorHex }}
                    />
                    <div className="min-w-0">
                      <p className="text-[10.5px] ft-muted">{c.slotLabel}</p>
                      <p className="text-xs mt-0.5">{c.item}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs ft-secondary">{activeOutfit.proportionTip}</p>
            </section>
          )}

          {critiqueExpanded && critiqueReport && (
            <section className="rounded-2xl ft-card p-5 space-y-4 animate-page-enter">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] ft-muted inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>
                    {pick(locale, {
                      en: 'Design Critique & AI Prompts',
                      es: 'Crítica de Diseño y Prompts IA',
                      zh: '设计总监意见与多模型生图提示词',
                    })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setCritiqueExpanded(false)}
                  className="text-xs ft-muted hover:text-[var(--ink)] cursor-pointer"
                >
                  {pick(locale, { en: 'Close', es: 'Cerrar', zh: '收起' })}
                </button>
              </div>

              <div className="space-y-2 text-xs leading-relaxed">
                <p>
                  <strong className="text-[var(--signal-sage)]">
                    {pick(locale, { en: '✓ Structure:', es: '✓ Estructura:', zh: '✓ 结构亮点：' })}
                  </strong>{' '}
                  <span className="ft-secondary">{critiqueReport.strengthLine}</span>
                </p>
                <p>
                  <strong className="text-[var(--signal-vermilion)]">
                    {pick(locale, { en: '△ Watch-out:', es: '△ Atención:', zh: '△ 优化建议：' })}
                  </strong>{' '}
                  <span className="ft-secondary">{critiqueReport.watchOutLine}</span>
                </p>
                <p>
                  <strong>
                    {pick(locale, { en: '● Color Balance:', es: '● Color:', zh: '● 色彩与层次：' })}
                  </strong>{' '}
                  <span className="ft-secondary">{critiqueReport.chromaticNote}</span>
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-medium ft-muted">
                  {pick(locale, {
                    en: '1-Tap Recommended Iterations:',
                    es: 'Iteraciones Recomendadas en 1 Toque:',
                    zh: '一键应用推荐改款方向：',
                  })}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {critiqueReport.nextIterations.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => void handleApplyChange(it.prompt, false)}
                      className="p-2.5 rounded-xl ft-pill text-left space-y-0.5 cursor-pointer"
                    >
                      <p className="text-xs font-semibold">{it.label}</p>
                      <p className="text-[11px] ft-muted line-clamp-1">{it.reason}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--whisper-line)] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-full ft-wash p-0.5 text-[11px]">
                    {(
                      [
                        { id: 'mj', label: 'Midjourney / Flux' },
                        { id: 'gpt', label: 'ChatGPT / Nano Banana' },
                        { id: 'cn', label: '即梦 / 豆包' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPromptModelTab(m.id)}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          promptModelTab === m.id ? 'ft-pill-active' : 'ft-muted'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const txt =
                        promptModelTab === 'mj'
                          ? critiqueReport.aiRenderPrompts.midjourneyFlux
                          : promptModelTab === 'gpt'
                            ? critiqueReport.aiRenderPrompts.chatgptNanoBanana
                            : critiqueReport.aiRenderPrompts.jimengDoubaoZh;
                      void navigator.clipboard.writeText(txt).then(() =>
                        onNotify(
                          pick(locale, {
                            en: 'Image prompt copied — paste into your AI & press ⌘V here to compare!',
                            es: 'Prompt copiado para tu IA.',
                            zh: '生图提示词已复制——在你的 AI 出图后可直接 ⌘V 粘贴回来对比！',
                          }),
                        ),
                      );
                    }}
                    className="px-3 py-1 rounded-full ft-btn-primary text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{pick(locale, { en: 'Copy Prompt', es: 'Copiar', zh: '复制提示词' })}</span>
                  </button>
                </div>
                <p className="text-[11.5px] ft-secondary ft-wash p-3 rounded-xl leading-relaxed select-all">
                  {promptModelTab === 'mj'
                    ? critiqueReport.aiRenderPrompts.midjourneyFlux
                    : promptModelTab === 'gpt'
                      ? critiqueReport.aiRenderPrompts.chatgptNanoBanana
                      : critiqueReport.aiRenderPrompts.jimengDoubaoZh}
                </p>
              </div>
            </section>
          )}

          {communityExpanded && (
            <section className="rounded-2xl ft-card p-5 space-y-3.5 animate-page-enter">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] ft-muted inline-flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                  <span>
                    {pick(locale, {
                      en: `Community Design Notes (${comments.length})`,
                      es: `Notas de la Comunidad (${comments.length})`,
                      zh: `社区改款意见与实穿讨论（${comments.length}）`,
                    })}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setCommunityExpanded(false)}
                  className="text-xs ft-muted hover:text-[var(--ink)] cursor-pointer"
                >
                  {pick(locale, { en: 'Close', es: 'Cerrar', zh: '收起' })}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  pick(locale, {
                    en: '✨ Love the collar & shoulder line',
                    es: '✨ Me encanta el cuello y hombro',
                    zh: '✨ 领型与肩线设计很有辨识度',
                  }),
                  pick(locale, {
                    en: '🧵 Would wear a washed linen summer version',
                    es: '🧵 Lo usaría en lino lavado de verano',
                    zh: '🧵 如果出一版春夏水洗亚麻一定很实穿',
                  }),
                  pick(locale, {
                    en: '📏 5cm shorter hem would fit 160cm frames great',
                    es: '📏 5cm más corto quedaría genial en 160cm',
                    zh: '📏 下摆改短 5cm 对 160cm 小个子会更友好',
                  }),
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={postingComment}
                    onClick={() => void handlePostCommunityNote(chip)}
                    className="px-3 py-1 rounded-full ft-pill text-[11.5px] cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handlePostCommunityNote();
                }}
                className="flex items-center gap-2 rounded-full ft-wash p-1.5 pl-3.5"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={pick(locale, {
                    en: 'Share a styling note, fabric wish, or fit feedback…',
                    es: 'Comparte una idea de tejido, talla o combinación…',
                    zh: '写下你的面料建议、实穿比例感受或改款想法…',
                  })}
                  className="flex-1 bg-transparent text-xs placeholder:text-[var(--ink-muted)] focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim() || postingComment}
                  className="px-3.5 py-1.5 rounded-full ft-btn-primary disabled:opacity-30 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>{pick(locale, { en: 'Post', es: 'Enviar', zh: '发表' })}</span>
                </button>
              </form>

              {comments.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl ft-wash text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px] ft-muted">
                        <span className="font-medium text-[var(--ink)]">{c.authorHandle}</span>
                        <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="ft-secondary leading-relaxed">{c.body}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs ft-muted">
                  {pick(locale, {
                    en: 'Be the first to share a design opinion or fabric idea on this piece.',
                    es: 'Sé la primera persona en dejar una opinión de diseño.',
                    zh: '成为第一个为这件作品留下改款建议或穿搭想法的人。',
                  })}
                </p>
              )}
            </section>
          )}

          {/* Quiet Secondary Tools Row */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs ft-secondary">
            <button
              type="button"
              onClick={() => setCritiqueExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>
                {pick(locale, {
                  en: 'Design Critique & AI Prompts',
                  es: 'Crítica y Prompts IA',
                  zh: '设计意见与生图词',
                })}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCommunityExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>
                {pick(locale, {
                  en: `Community Notes${comments.length > 0 ? ` (${comments.length})` : ''}`,
                  es: `Comunidad${comments.length > 0 ? ` (${comments.length})` : ''}`,
                  zh: `社区讨论${comments.length > 0 ? ` (${comments.length})` : ''}`,
                })}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setOutfitExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <Shirt className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>{pick(locale, { en: 'Outfit Ideas', es: 'Combinaciones', zh: '成套搭配建议' })}</span>
            </button>

            <button
              type="button"
              onMouseEnter={() => {
                void import('./CutSheetModal');
              }}
              onClick={() => setCutSheetOpen(true)}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <PatternBlockIcon className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
              <span>{pick(locale, { en: 'Size Spec & BOM (XS–XL)', es: 'Ficha de Medidas', zh: '打版推码与用料单' })}</span>
            </button>

            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>{pick(locale, { en: 'Compare Pieces', es: 'Comparar', zh: '两件对比' })}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPlaybookState({
                  design: displayedLook,
                  previewImageUrl: visual.imageUrl,
                })
              }
              className="inline-flex items-center gap-1.5 text-[var(--signal-vermilion)] font-medium hover:underline transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Make & Market With My AI',
                  es: 'Crear y Promocionar con mi IA',
                  zh: '用我的 AI 复刻并借名片宣发',
                })}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAiImportModal}
              className="inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{pick(locale, { en: 'Paste AI Packet', es: 'Importar IA', zh: '粘贴 AI 方案' })}</span>
            </button>

            {onOpenSupportModal && (
              <button
                type="button"
                onClick={() => onOpenSupportModal('patron')}
                className="inline-flex items-center gap-1 hover:text-[var(--signal-vermilion)] transition-colors cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-[var(--signal-vermilion)] fill-current" />
                <span>{pick(locale, { en: 'Support · Pro', es: 'Apoyar · Pro', zh: '公益支持 · Pro' })}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Lazy-Loaded Studio Modals */}
      <Suspense fallback={null}>
        {voiceSheetOpen && (
          <VoiceCaptureSheet
            open={voiceSheetOpen}
            isListening={voice.isListening}
            isSupported={voice.isSupported}
            audioLevels={voice.audioLevels}
            transcript={inputText}
            error={voice.error}
            hasExistingDesign={true}
            locale={locale}
            onChangeTranscript={setInputText}
            onToggleListening={voice.toggleListening}
            onSubmit={(txt) => void handleApplyChange(txt, false)}
            onClose={() => {
              if (voice.isListening) voice.stopListening();
              setVoiceSheetOpen(false);
            }}
          />
        )}

        {compareOpen && (
          <CompareFitModal
            open={compareOpen}
            primaryLook={displayedLook}
            allLooks={feedLooks}
            fitProfile={fitProfile}
            locale={locale}
            onSelectLook={(nextLook) => onOpenLook(nextLook)}
            onClose={() => setCompareOpen(false)}
          />
        )}

        {cutSheetOpen && (
          <CutSheetModal
            open={cutSheetOpen}
            onClose={() => setCutSheetOpen(false)}
            design={displayedLook}
            locale={locale}
            onOpenSupportModal={onOpenSupportModal}
            onNotify={onNotify}
          />
        )}

        {shareKitOpen && (
          <ShareKitModal
            open={shareKitOpen}
            look={activeLook}
            locale={locale}
            onCopyPermalink={() => onCopyShareLink(activeLook)}
            onOpenPosterExport={() => onOpenPoster(activeLook)}
            onExportBeforeAfter={
              sourceBeforeRemix ? () => void handleExportBeforeAfter() : undefined
            }
            onOpenConnectAi={onOpenAgentDrawer}
            onClose={() => setShareKitOpen(false)}
          />
        )}

        {dragCardOpen && (
          <WillItDragModal
            open={dragCardOpen}
            design={displayedLook}
            defaultHeightCm={fitProfile.heightCm}
            locale={locale}
            onAutoTailorHem={(prompt) => void handleApplyChange(prompt, false)}
            onOpenSupportModal={onOpenSupportModal}
            onNotify={onNotify}
            onClose={() => setDragCardOpen(false)}
          />
        )}

        {vtonOpen && (
          <VirtualTryOnModal
            open={vtonOpen}
            design={displayedLook}
            userHeightCm={fitProfile.heightCm}
            byokConfig={config}
            locale={locale}
            onApplyRenderedImage={(dataUrl) => onAttachImageToActive(dataUrl)}
            onOpenByokSettings={onOpenAgentDrawer}
            onNotify={onNotify}
            onClose={() => setVtonOpen(false)}
          />
        )}

        {microBatchOpen && (
          <MicroBatchModal
            open={microBatchOpen}
            design={displayedLook}
            fitProfile={fitProfile}
            authorHandle={authorHandle}
            locale={locale}
            onUpdateFitProfile={onUpdateFitProfile}
            onNotify={onNotify}
            onClose={() => setMicroBatchOpen(false)}
          />
        )}

        {playbookState && (
          <AiPlaybookModal
            open={Boolean(playbookState)}
            design={playbookState.design}
            customVisualPrompt={playbookState.customVisualPrompt}
            variantLabel={playbookState.variantLabel}
            previewImageUrl={playbookState.previewImageUrl}
            defaultStudioHandle={authorHandle}
            locale={locale}
            onOpenMyCard={(h) => onOpenDesignerCard(h)}
            onOpenProtocolHub={onOpenProtocolHub}
            onOpenSupportModal={onOpenSupportModal}
            onClose={() => setPlaybookState(null)}
          />
        )}
      </Suspense>
    </div>
  );
};
