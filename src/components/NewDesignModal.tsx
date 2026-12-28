import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Loader2,
  RotateCcw,
  Scissors,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { removeGarmentBackgroundClientSide } from '../engine/garmentCutout';
import { optimizeStudioPhotoFile, OptimizedStudioPhoto } from '../engine/imageOptimizer';
import { ColorSwatch, GarmentCategory, Locale } from '../types/fashion';

export interface PhotoCreationPayload {
  photoDataUrl: string;
  extractedPalette: ColorSwatch[];
  category: GarmentCategory;
  focusZone: 'collar' | 'fabric' | 'cut' | 'length';
  brief: string;
  cutoutApplied?: boolean;
}

interface NewDesignModalProps {
  open: boolean;
  locale: Locale;
  isGenerating: boolean;
  onCreateFromPhoto: (payload: PhotoCreationPayload) => Promise<void>;
  onCreateFromBrief: (brief: string) => Promise<void>;
  onClose: () => void;
}

const GARMENT_TYPES: Array<{ id: GarmentCategory; en: string; es: string; zh: string }> = [
  { id: 'trench', en: 'Trench / Coat', es: 'Abrigo / Trench', zh: '风衣 / 大衣' },
  { id: 'dress', en: 'Dress', es: 'Vestido', zh: '连衣裙' },
  { id: 'blazer', en: 'Blazer', es: 'Blazer', zh: '西装外套' },
  { id: 'shirt', en: 'Shirt', es: 'Camisa', zh: '衬衫' },
  { id: 'jacket', en: 'Jacket', es: 'Chaqueta', zh: '短夹克' },
  { id: 'hoodie', en: 'Knit / Sweater', es: 'Punto / Suéter', zh: '针织 / 卫衣' },
];

const CHANGE_TARGETS: Array<{
  id: 'collar' | 'fabric' | 'cut' | 'length';
  en: string;
  es: string;
  zh: string;
  hintEn: string;
  hintEs: string;
  hintZh: string;
}> = [
  {
    id: 'fabric',
    en: 'Fabric & Drape',
    es: 'Tejido y Caída',
    zh: '面料与垂感',
    hintEn: 'Keep the silhouette, switch to washed Belgian linen with softer drape',
    hintEs: 'Mantener la silueta, cambiar a lino lavado con caída suave',
    hintZh: '保留原版廓形，换成更透气垂顺的水洗比利时亚麻',
  },
  {
    id: 'collar',
    en: 'Collar & Neckline',
    es: 'Cuello y Escote',
    zh: '领型与肩线',
    hintEn: 'Refine into a clean Song mandarin stand collar with relaxed shoulder line',
    hintEs: 'Cambiar a cuello Mao limpio con hombro relajado',
    hintZh: '改成克制的宋代立领，肩线微落更显利落',
  },
  {
    id: 'length',
    en: 'Length & Hem',
    es: 'Largo y Bajo',
    zh: '衣长与比例',
    hintEn: 'Shorten hem 6cm for cleaner high-waist proportion on petite frames',
    hintEs: 'Acortar el bajo 6cm para mejor proporción en talla petite',
    hintZh: '下摆改短 6cm，拉高腰线更适合小个子实穿比例',
  },
  {
    id: 'cut',
    en: 'Silhouette & Details',
    es: 'Corte y Detalles',
    zh: '廓形与细节',
    hintEn: 'Cinch the waist with a sculpted draped belt and clean hidden placket',
    hintEs: 'Entallar cintura con cinturón drapeado y cierre oculto',
    hintZh: '增加自然垂坠长腰带并改为极简暗门襟设计',
  },
];

const ZERO_TYPING_FABRICS = [
  { id: 'linen', en: 'Washed Belgian Linen', es: 'Lino Belga Lavado', zh: '水洗比利时亚麻' },
  { id: 'silk', en: 'Mulberry Silk', es: 'Seda Morera', zh: '重磅桑蚕真丝' },
  { id: 'wool', en: 'Double-Faced Wool', es: 'Lana Doble Faz', zh: '双面美利奴羊毛呢' },
  { id: 'organza', en: 'Sheer Silk Organza', es: 'Organza de Seda', zh: '透光真丝欧根纱' },
  { id: 'leather', en: 'Soft Botanical Leather', es: 'Piel Botánica Suave', zh: '植物鞣软皮' },
] as const;

const ZERO_TYPING_DETAILS = [
  { id: 'mandarin', en: 'Song Mandarin Collar', es: 'Cuello Mao', zh: '宋代克制立领' },
  { id: 'belt', en: 'Sculpted Waist Belt', es: 'Cinturón Esculpido', zh: '立体收腰长腰带' },
  { id: 'petite', en: 'Petite -6cm Clean Midi', es: 'Midi Petite -6cm', zh: '小个子 -6cm 利落中长' },
  { id: 'pleats', en: 'Origami Micro-Pleats', es: 'Micro-Plisado Origami', zh: '手工建筑折纸压褶' },
] as const;

const ZERO_TYPING_TONES = [
  { id: 'bone', hex: '#EAE5DC', en: 'Raw Bone-White', es: 'Blanco Hueso', zh: '原色骨白' },
  { id: 'ink', hex: '#1C1C1E', en: 'Obsidian Ink', es: 'Tinta Obsidiana', zh: '曜石墨黑' },
  { id: 'vermilion', hex: '#B54332', en: 'Vermilion Clay', es: 'Arcilla Bermellón', zh: '朱砂陶红' },
  { id: 'moss', hex: '#555E4A', en: 'Botanical Moss', es: 'Musgo Botánico', zh: '植物苔绿' },
] as const;

/**
 * V2.0 Human-First Creation Entry (+ New Design):
 * - Tab 1: Start from any photo -> auto-extracts 3 real color swatches in <40ms + 1-click On-Device 2D Studio Cutout ($0 API cost!)
 * - Tab 2: Zero-Typing Chip Builder (tap silhouette + fabric + detail + color -> instant garment spec without typing!).
 */
export const NewDesignModal: React.FC<NewDesignModalProps> = ({
  open,
  locale,
  isGenerating,
  onCreateFromPhoto,
  onCreateFromBrief,
  onClose,
}) => {
  const [tab, setTab] = useState<'photo' | 'brief'>('photo');
  const [photo, setPhoto] = useState<OptimizedStudioPhoto | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [cuttingOut, setCuttingOut] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [category, setCategory] = useState<GarmentCategory>('trench');
  const [focusZone, setFocusZone] = useState<'collar' | 'fabric' | 'cut' | 'length'>('fabric');
  const [photoNote, setPhotoNote] = useState('');
  const [chipFabric, setChipFabric] = useState<string>('linen');
  const [chipDetail, setChipDetail] = useState<string>('mandarin');
  const [chipTone, setChipTone] = useState<string>('bone');
  const [scratchBrief, setScratchBrief] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPaste = (e: ClipboardEvent) => {
      if (tab !== 'photo') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            void processFile(blob);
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
  }, [open, tab, onClose]);

  const processFile = async (file: File) => {
    setOptimizing(true);
    setPhotoError(null);
    setCutoutUrl(null);
    try {
      const optimized = await optimizeStudioPhotoFile(file);
      setPhoto(optimized);
    } catch {
      setPhotoError(
        pick(locale, {
          en: 'Could not read that image. Try JPG, PNG, or WebP.',
          es: 'No pudimos leer esa imagen. Prueba JPG, PNG o WebP.',
          zh: '图片解析失败，请换一张 JPG / PNG / WebP 图片。',
        }),
      );
    } finally {
      setOptimizing(false);
    }
  };

  const handleToggleCutout = async () => {
    if (!photo) return;
    if (cutoutUrl) {
      setCutoutUrl(null);
      return;
    }
    setCuttingOut(true);
    setPhotoError(null);
    try {
      const res = await removeGarmentBackgroundClientSide(photo.dataUrl, {
        plate: 'stone',
      });
      setCutoutUrl(res.dataUrl);
    } catch {
      setPhotoError(
        pick(locale, {
          en: 'Could not isolate background automatically on this photo.',
          es: 'No se pudo limpiar el fondo automáticamente.',
          zh: '这张图背景较复杂，暂无法自动抠底，可直接使用原图。',
        }),
      );
    } finally {
      setCuttingOut(false);
    }
  };

  if (!open) return null;

  const activeTarget = CHANGE_TARGETS.find((t) => t.id === focusZone) ?? CHANGE_TARGETS[0];
  const displayPhotoUrl = cutoutUrl || photo?.dataUrl || '';

  const handleSubmitPhoto = async () => {
    if (!photo) return;
    const defaultNote = pick(locale, {
      en: activeTarget.hintEn,
      es: activeTarget.hintEs,
      zh: activeTarget.hintZh,
    });
    await onCreateFromPhoto({
      photoDataUrl: displayPhotoUrl,
      extractedPalette: photo.extractedPalette,
      category,
      focusZone,
      brief: photoNote.trim() || defaultNote,
      cutoutApplied: Boolean(cutoutUrl),
    });
    onClose();
  };

  const handleSubmitBrief = async (override?: string) => {
    const text = (override ?? scratchBrief).trim();
    if (!text) return;
    await onCreateFromBrief(text);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[78] bg-black/52 backdrop-blur-[7px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New Design"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl animate-sheet-up sm:animate-modal-pop"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void processFile(f);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-center justify-between gap-3 border-b border-[var(--whisper-line)]">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              {pick(locale, {
                en: 'Start a New Design',
                es: 'Crear Nuevo Diseño',
                zh: '开启你的新设计 / 传图改款',
              })}
            </h2>
            <p className="text-xs ft-secondary mt-0.5">
              {pick(locale, {
                en: 'Drop any garment photo for instant palette & 2D cutout cleanup, or describe a silhouette from scratch.',
                es: 'Sube una foto para extraer su paleta y limpiar el fondo, o descríbela desde cero.',
                zh: '上传任意穿搭图/网店截图自动提取色卡与端侧一键抠底，或直接描述灵感。',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full ft-wash flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close new design modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 2-Path Mode Selector */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 p-1 rounded-full ft-wash text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('photo')}
              className={`py-2 rounded-full inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'photo' ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Start from a Photo',
                  es: 'Desde una Foto',
                  zh: '拍照 / 传图改款',
                })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('brief')}
              className={`py-2 rounded-full inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'brief' ? 'ft-pill-active' : 'ft-secondary hover:text-[var(--ink)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: 'Tap Chips (No Typing)',
                  es: 'Elegir Etiquetas (Sin Escribir)',
                  zh: '点选标签免打字设计',
                })}
              </span>
            </button>
          </div>
        </div>

        {/* TAB 1: PHOTO-FIRST REDESIGN */}
        {tab === 'photo' ? (
          <div className="p-6 space-y-5">
            {!photo ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const f = e.dataTransfer.files?.[0];
                  if (f && f.type.startsWith('image/')) void processFile(f);
                }}
                className="w-full rounded-2xl border-2 border-dashed border-[var(--whisper-line)] hover:border-[var(--signal-vermilion)] ft-card px-6 py-10 flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer"
              >
                {optimizing ? (
                  <Loader2 className="w-7 h-7 animate-spin text-[var(--signal-vermilion)]" />
                ) : (
                  <div className="w-12 h-12 rounded-full ft-wash flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {pick(locale, {
                      en: 'Upload any garment photo or paste screenshot (⌘V)',
                      es: 'Sube una foto de prenda o pega captura (⌘V)',
                      zh: '点此上传衣服照片 / 电商截图，或直接 ⌘V 粘贴',
                    })}
                  </p>
                  <p className="text-xs ft-muted">
                    {pick(locale, {
                      en: 'Instant local color extraction & 2D studio cutout · $0 AI cost · 100% private',
                      es: 'Extracción local de color y recorte 2D al instante · 100% privado',
                      zh: '端侧瞬间提取真实色卡 + 一键净底抠图 · 零等待 · 发布前仅留在本地',
                    })}
                  </p>
                </div>
              </button>
            ) : (
              <div className="flex gap-4 items-start p-3.5 rounded-2xl ft-card">
                <div className="w-24 aspect-[3/4] rounded-lg overflow-hidden ft-wash shrink-0">
                  <img
                    src={displayPhotoUrl}
                    alt="Uploaded garment"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--signal-sage)]">
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {cutoutUrl
                          ? pick(locale, {
                              en: 'Studio backdrop cleaned (2D Cutout)',
                              es: 'Fondo limpio (Recorte 2D)',
                              zh: '已完成端侧净底抠图',
                            })
                          : pick(locale, {
                              en: 'Palette extracted automatically',
                              es: 'Paleta extraída automáticamente',
                              zh: '已自动提取衣物真实色卡',
                            })}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="text-[11px] ft-muted hover:text-[var(--ink)] underline cursor-pointer"
                    >
                      {pick(locale, { en: 'Replace', es: 'Cambiar', zh: '换一张' })}
                    </button>
                  </div>

                  {/* Real Extracted Swatches */}
                  <div className="flex flex-wrap gap-1.5">
                    {photo.extractedPalette.map((sw) => (
                      <span
                        key={sw.hex}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ft-wash text-[11px]"
                      >
                        <span
                          className="w-3 h-3 rounded-full ring-1 ring-current/15"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span>{locale === 'zh' ? sw.name : sw.nameEn}</span>
                      </span>
                    ))}
                  </div>

                  {/* V2.0 On-Device 2D Studio Cutout Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={cuttingOut}
                      onClick={() => void handleToggleCutout()}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        cutoutUrl ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {cuttingOut ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : cutoutUrl ? (
                        <RotateCcw className="w-3 h-3" />
                      ) : (
                        <Scissors className="w-3 h-3 text-[var(--signal-vermilion)]" />
                      )}
                      <span>
                        {cutoutUrl
                          ? pick(locale, {
                              en: 'Restore Original BG',
                              es: 'Restaurar Fondo',
                              zh: '恢复原背景',
                            })
                          : pick(locale, {
                              en: 'Studio Cutout (Clean BG)',
                              es: 'Limpiar Fondo 2D',
                              zh: '一键净底抠图（博物馆灰底）',
                            })}
                      </span>
                    </button>

                    <span className="text-[11px] ft-muted">
                      {photo.width}×{photo.height}px · {photo.sizeKb}KB
                    </span>
                  </div>
                </div>
              </div>
            )}

            {photoError && <p className="text-xs text-[var(--signal-vermilion)]">{photoError}</p>}

            {/* Quick Garment Type */}
            <div className="space-y-2">
              <p className="text-xs font-medium ft-secondary">
                {pick(locale, { en: 'Garment type', es: 'Tipo de prenda', zh: '这件衣服属于' })}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {GARMENT_TYPES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setCategory(g.id)}
                    className={`px-3 py-1.5 rounded-full text-xs cursor-pointer ${
                      category === g.id ? 'ft-pill-active' : 'ft-pill'
                    }`}
                  >
                    {pick(locale, { en: g.en, es: g.es, zh: g.zh })}
                  </button>
                ))}
              </div>
            </div>

            {/* What design point to tweak first */}
            <div className="space-y-2">
              <p className="text-xs font-medium ft-secondary">
                {pick(locale, {
                  en: 'What would you like to redesign first?',
                  es: '¿Qué detalle quieres cambiar primero?',
                  zh: '你最想先改它的哪个设计点？',
                })}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {CHANGE_TARGETS.map((tgt) => (
                  <button
                    key={tgt.id}
                    type="button"
                    onClick={() => setFocusZone(tgt.id)}
                    className={`p-2.5 rounded-xl text-left text-xs cursor-pointer ${
                      focusZone === tgt.id ? 'ft-pill-active' : 'ft-pill'
                    }`}
                  >
                    {pick(locale, { en: tgt.en, es: tgt.es, zh: tgt.zh })}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional 1-line edit note */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium ft-secondary">
                {pick(locale, {
                  en: 'Describe your tweak (optional)',
                  es: 'Describe tu ajuste (opcional)',
                  zh: '补充你的改款想法（选填）',
                })}
              </label>
              <input
                type="text"
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
                placeholder={pick(locale, {
                  en: activeTarget.hintEn,
                  es: activeTarget.hintEs,
                  zh: activeTarget.hintZh,
                })}
                className="w-full px-4 py-2.5 rounded-2xl ft-card text-sm placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--pill-active-ring)]"
              />
            </div>

            <button
              type="button"
              disabled={!photo || isGenerating}
              onClick={() => void handleSubmitPhoto()}
              className="w-full py-3 rounded-full ft-btn-primary disabled:opacity-35 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>
                {pick(locale, {
                  en: 'Open Photo in Design Studio',
                  es: 'Abrir Foto en el Estudio',
                  zh: '带着这张图进入改款工作台',
                })}
              </span>
            </button>
          </div>
        ) : (
          /* TAB 2: ZERO-TYPING VISUAL CHIP BUILDER (+ OPTIONAL CUSTOM WORDS) */
          <div className="p-6 space-y-4">
            {/* 1. Garment Silhouette */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium ft-secondary block">
                {pick(locale, { en: '1. Tap Piece Type:', es: '1. Tipo de Prenda:', zh: '1. 点选品类：' })}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {GARMENT_TYPES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setCategory(g.id)}
                    className={`px-3 py-1.5 rounded-full text-xs cursor-pointer ${
                      category === g.id ? 'ft-btn-primary font-medium' : 'ft-pill'
                    }`}
                  >
                    {pick(locale, { en: g.en, es: g.es, zh: g.zh })}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Fabric & Color Tone */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium ft-secondary block">
                {pick(locale, { en: '2. Tap Fabric & Color:', es: '2. Tejido y Color:', zh: '2. 点选面料与主色：' })}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ZERO_TYPING_FABRICS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setChipFabric(f.id)}
                    className={`px-3 py-1.5 rounded-full text-xs cursor-pointer ${
                      chipFabric === f.id ? 'ft-pill-active font-medium' : 'ft-pill'
                    }`}
                  >
                    {pick(locale, { en: f.en, es: f.es, zh: f.zh })}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ZERO_TYPING_TONES.map((tItem) => (
                  <button
                    key={tItem.id}
                    type="button"
                    onClick={() => setChipTone(tItem.id)}
                    className={`px-2.5 py-1 rounded-full text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer ${
                      chipTone === tItem.id ? 'ft-pill-active font-medium' : 'ft-pill'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full ring-1 ring-black/20"
                      style={{ backgroundColor: tItem.hex }}
                    />
                    <span>{pick(locale, { en: tItem.en, es: tItem.es, zh: tItem.zh })}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Signature Cut Detail */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium ft-secondary block">
                {pick(locale, { en: '3. Tap Signature Detail:', es: '3. Detalle Clave:', zh: '3. 点选剪裁亮点：' })}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ZERO_TYPING_DETAILS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setChipDetail(d.id)}
                    className={`px-3 py-1.5 rounded-full text-xs cursor-pointer ${
                      chipDetail === d.id ? 'ft-pill-active font-medium' : 'ft-pill'
                    }`}
                  >
                    {pick(locale, { en: d.en, es: d.es, zh: d.zh })}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional extra words (never required!) */}
            <input
              type="text"
              value={scratchBrief}
              onChange={(e) => setScratchBrief(e.target.value)}
              placeholder={pick(locale, {
                en: 'Optional: add your own note (not required — chips above already work!)…',
                es: 'Opcional: añade una nota extra (no es necesario escribir)…',
                zh: '选填：补充一句个人想法（不填也可直接点下方按钮生成！）…',
              })}
              className="w-full rounded-2xl ft-card px-4 py-2.5 text-xs placeholder:text-[var(--ink-muted)] focus:outline-none"
            />

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                const gObj = GARMENT_TYPES.find((g) => g.id === category) ?? GARMENT_TYPES[0];
                const fObj = ZERO_TYPING_FABRICS.find((f) => f.id === chipFabric) ?? ZERO_TYPING_FABRICS[0];
                const dObj = ZERO_TYPING_DETAILS.find((d) => d.id === chipDetail) ?? ZERO_TYPING_DETAILS[0];
                const tObj = ZERO_TYPING_TONES.find((tItem) => tItem.id === chipTone) ?? ZERO_TYPING_TONES[0];
                const composed =
                  scratchBrief.trim() ||
                  pick(locale, {
                    en: `${tObj.en} (${tObj.hex}) ${fObj.en} ${gObj.en} featuring ${dObj.en}`,
                    es: `${gObj.es} en ${fObj.es} color ${tObj.es} (${tObj.hex}) con ${dObj.es}`,
                    zh: `${tObj.zh}（${tObj.hex}）${fObj.zh}${gObj.zh}，采用${dObj.zh}设计`,
                  });
                void handleSubmitBrief(composed);
              }}
              className="w-full py-3 rounded-full ft-btn-primary disabled:opacity-35 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {pick(locale, {
                  en: 'Create Design, Cut-Sheet & .DXF →',
                  es: 'Crear Diseño, Tabla XS–XL y .DXF →',
                  zh: '一键生成设计、尺寸表与 1:1 纸样 →',
                })}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
