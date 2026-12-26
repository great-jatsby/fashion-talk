import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CloudUpload,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { EDITORIAL_ISSUES, EditorialIssueId } from '../data/editorialIssues';
import { pick } from '../data/i18n';
import { parseVoiceDesign } from '../engine/fashionNlu';
import { removeGarmentBackgroundClientSide } from '../engine/garmentCutout';
import { OptimizedStudioPhoto, optimizeStudioPhotoFile } from '../engine/imageOptimizer';
import {
  ColorSwatch,
  FashionDesign,
  GarmentCategory,
  GarmentLength,
  Locale,
} from '../types/fashion';

interface StudioLookUploadModalProps {
  open: boolean;
  defaultHandle: string;
  locale: Locale;
  onImportComplete: (design: FashionDesign, publishToCloud: boolean) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: GarmentCategory; en: string; es: string; zh: string }> = [
  { id: 'coat', en: 'Coat', es: 'Abrigo', zh: '大衣' },
  { id: 'trench', en: 'Trench', es: 'Gabardina', zh: '风衣' },
  { id: 'blazer', en: 'Blazer', es: 'Blazer', zh: '西装' },
  { id: 'dress', en: 'Dress', es: 'Vestido', zh: '连衣裙' },
  { id: 'jacket', en: 'Jacket', es: 'Chaqueta', zh: '夹克' },
  { id: 'shirt', en: 'Shirt', es: 'Camisa', zh: '衬衫' },
  { id: 'hoodie', en: 'Knit / Pullover', es: 'Punto', zh: '针织' },
];

const LENGTHS: Array<{ id: GarmentLength; en: string; es: string; zh: string }> = [
  { id: 'cropped', en: 'Cropped', es: 'Corto', zh: '短款' },
  { id: 'hip', en: 'Hip', es: 'Cadera', zh: '常规盖臀' },
  { id: 'midi', en: 'Midi', es: 'Midi', zh: '中长款' },
  { id: 'maxi', en: 'Maxi', es: 'Largo', zh: '及踝长款' },
];

/**
 * V2.0 Multi-Angle Upstream Studio Look Importer:
 * - Front Cover + Optional Back View + Fabric Macro photo slots (auto-compressed <= 220KB WebP)
 * - 1-click On-Device 2D Studio Cutout ($0 API cost)
 * - Editorial Issue Drop tagging & instant Shopify Fit Widget activation
 */
export const StudioLookUploadModal: React.FC<StudioLookUploadModalProps> = ({
  open,
  defaultHandle,
  locale,
  onImportComplete,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [voiceNote, setVoiceNote] = useState('');
  const [category, setCategory] = useState<GarmentCategory>('coat');
  const [length, setLength] = useState<GarmentLength>('midi');
  const [weightGsm, setWeightGsm] = useState<number>(320);
  const [editorialIssue, setEditorialIssue] = useState<EditorialIssueId | ''>('');
  const [imageUrlInput, setImageUrlInput] = useState('');

  const [optimized, setOptimized] = useState<OptimizedStudioPhoto | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [cuttingOut, setCuttingOut] = useState(false);

  const [backPhoto, setBackPhoto] = useState<OptimizedStudioPhoto | null>(null);
  const [detailPhoto, setDetailPhoto] = useState<OptimizedStudioPhoto | null>(null);

  const [optimizing, setOptimizing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dragSlot, setDragSlot] = useState<'front' | 'back' | 'detail' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const backFileRef = useRef<HTMLInputElement | null>(null);
  const detailFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (
    file: File | undefined,
    slot: 'front' | 'back' | 'detail',
  ) => {
    if (!file) return;
    setOptimizing(true);
    setError(null);
    try {
      const res = await optimizeStudioPhotoFile(file);
      if (slot === 'front') {
        setOptimized(res);
        setCutoutUrl(null);
        setImageUrlInput('');
      } else if (slot === 'back') {
        setBackPhoto(res);
      } else {
        setDetailPhoto(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image file.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleToggleCutout = async () => {
    if (!optimized) return;
    if (cutoutUrl) {
      setCutoutUrl(null);
      return;
    }
    setCuttingOut(true);
    setError(null);
    try {
      const res = await removeGarmentBackgroundClientSide(optimized.dataUrl, {
        plate: 'stone',
      });
      setCutoutUrl(res.dataUrl);
    } catch {
      setError(
        pick(locale, {
          en: 'Could not clean backdrop automatically on this photo.',
          es: 'No se pudo limpiar el fondo automáticamente.',
          zh: '该图片背景较复杂，暂无法自动抠底，可直接发布原图。',
        }),
      );
    } finally {
      setCuttingOut(false);
    }
  };

  const previewUrl =
    cutoutUrl ||
    optimized?.dataUrl ||
    (imageUrlInput.trim().startsWith('http') ? imageUrlInput.trim() : '');
  const extractedPalette: ColorSwatch[] | null = optimized?.extractedPalette?.length
    ? optimized.extractedPalette
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNote = voiceNote.trim();
    const briefSeed = cleanNote || `${title.trim() || 'Atelier'} ${category} ${length}`;
    const parsed = parseVoiceDesign(briefSeed, null, locale);
    const cleanTitle =
      title.trim() ||
      (locale === 'zh' ? parsed.title : parsed.titleEn) ||
      `Studio ${category.charAt(0).toUpperCase() + category.slice(1)}`;

    setSubmitting(true);
    setError(null);
    try {
      const dna = {
        ...parsed.dna,
        category,
        length,
        palette: extractedPalette ?? parsed.dna.palette,
        fabrics: parsed.dna.fabrics.map((f, idx) =>
          idx === 0 ? { ...f, weightGsm } : f,
        ),
      };

      const nowIso = new Date().toISOString();
      const newLook: FashionDesign = {
        id: `studio-upload-${Date.now()}`,
        issueCode: `FT-${String(Math.floor(110 + Math.random() * 800))}`,
        title: cleanTitle,
        titleEn: cleanTitle,
        voiceQuote: cleanNote || `${cleanTitle} — studio original lookbook piece.`,
        authorHandle: defaultHandle.startsWith('@') ? defaultHandle : `@${defaultHandle}`,
        backdropMood: 'paper',
        dna,
        customImageUrl: previewUrl || undefined,
        backImageUrl: backPhoto?.dataUrl || undefined,
        detailImageUrl: detailPhoto?.dataUrl || undefined,
        editorialIssue: editorialIssue || undefined,
        cutoutApplied: Boolean(cutoutUrl),
        turns: [
          {
            id: `u-${Date.now()}`,
            role: 'user',
            text: cleanNote || cleanTitle,
            timestamp: nowIso,
            engineUsed: 'local',
          },
        ],
        versions: [
          {
            version: 1,
            label: 'v1 · Studio Original',
            title: cleanTitle,
            titleEn: cleanTitle,
            whisperNote: cleanNote || cleanTitle,
            promptQuote: cleanNote || cleanTitle,
            dna: structuredClone(dna),
            createdAt: nowIso,
          },
        ],
        likes: 1,
        remixes: 0,
        createdAt: nowIso,
        published: true,
      };

      await onImportComplete(newLook, true);
      setTitle('');
      setVoiceNote('');
      setOptimized(null);
      setCutoutUrl(null);
      setBackPhoto(null);
      setDetailPhoto(null);
      setImageUrlInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish studio look.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[76] bg-black/52 backdrop-blur-[7px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import Studio Lookbook Piece"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-modal-pop"
      >
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CloudUpload className="w-4 h-4 text-[var(--signal-vermilion)]" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] ft-muted">
              {pick(locale, {
                en: 'MULTI-ANGLE STUDIO LOOK IMPORTER',
                es: 'IMPORTAR LOOK MULTI-ÁNGULO',
                zh: '多视角工作室实拍作品发布器',
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full ft-wash flex items-center justify-center cursor-pointer"
            aria-label="Close studio importer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 sm:px-8 pb-8 space-y-5">
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl font-medium">
              {pick(locale, {
                en: 'Publish a real piece to your studio.',
                es: 'Publica una prenda real en tu estudio.',
                zh: '上传多角度实拍与细节微距，一键净底并激活防退货组件。',
              })}
            </h2>
            <p className="text-xs ft-secondary leading-relaxed">
              {pick(locale, {
                en: 'Add Front, optional Back & Fabric Macro shots (auto-compressed <= 220KB WebP with instant pigment swatches & 1-click 2D background cleanup).',
                es: 'Sube foto frontal y opcional espalda o detalle macro (WebP <= 220KB + paleta + recorte 2D).',
                zh: '支持正视图 + 背视图 + 面料微距 3 槽位（端侧压图 <=220KB、自动提取色卡、支持一键博物馆灰底抠图）。',
              })}
            </p>
          </div>

          {/* Photo Dropzone + Multi-Angle Slots + Live Palette Extraction */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
            <div className="sm:col-span-5 space-y-2.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0], 'front')}
              />
              <input
                ref={backFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0], 'back')}
              />
              <input
                ref={detailFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0], 'detail')}
              />

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (dragSlot !== 'front') setDragSlot('front');
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  if (dragSlot === 'front') setDragSlot(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragSlot(null);
                  const f = e.dataTransfer?.files?.[0];
                  if (f && f.type.startsWith('image/')) void handleFileChange(f, 'front');
                }}
                className={`w-full aspect-[3/4] rounded-2xl ft-card overflow-hidden flex flex-col items-center justify-center gap-2.5 p-3 text-center cursor-pointer transition-shadow ${
                  dragSlot === 'front' ? 'ring-2 ring-[var(--signal-vermilion)]' : ''
                }`}
              >
                {optimizing ? (
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--signal-vermilion)]" />
                ) : previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Studio preview"
                    className="w-full h-full object-cover rounded-xl"
                  />
                ) : (
                  <>
                    <span className="w-11 h-11 rounded-full ft-wash flex items-center justify-center">
                      <Upload className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-medium">
                      {pick(locale, {
                        en: '1 · Front Lookbook Photo',
                        es: '1 · Foto Frontal',
                        zh: '1 · 上传正面主图',
                      })}
                    </span>
                    <span className="text-[10.5px] ft-muted">
                      Auto-WebP · Auto Palette · 2D Cutout
                    </span>
                  </>
                )}
              </button>

              {/* Optional Back & Fabric Macro Slots */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => backFileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragSlot !== 'back') setDragSlot('back');
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    if (dragSlot === 'back') setDragSlot(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragSlot(null);
                    const f = e.dataTransfer?.files?.[0];
                    if (f && f.type.startsWith('image/')) void handleFileChange(f, 'back');
                  }}
                  className={`p-2 rounded-xl ft-card flex items-center gap-2 text-left text-[11px] cursor-pointer ${
                    dragSlot === 'back' ? 'ring-2 ring-[var(--signal-vermilion)]' : ''
                  }`}
                >
                  {backPhoto ? (
                    <img
                      src={backPhoto.dataUrl}
                      alt="Back view"
                      className="w-8 h-10 rounded object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-lg ft-wash flex items-center justify-center shrink-0">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <span className="truncate font-medium">
                    {backPhoto
                      ? pick(locale, { en: 'Back ✓', es: 'Espalda ✓', zh: '背面图 ✓' })
                      : pick(locale, { en: '+ Back View', es: '+ Espalda', zh: '+ 背面图' })}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => detailFileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragSlot !== 'detail') setDragSlot('detail');
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    if (dragSlot === 'detail') setDragSlot(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDragSlot(null);
                    const f = e.dataTransfer?.files?.[0];
                    if (f && f.type.startsWith('image/')) void handleFileChange(f, 'detail');
                  }}
                  className={`p-2 rounded-xl ft-card flex items-center gap-2 text-left text-[11px] cursor-pointer ${
                    dragSlot === 'detail' ? 'ring-2 ring-[var(--signal-vermilion)]' : ''
                  }`}
                >
                  {detailPhoto ? (
                    <img
                      src={detailPhoto.dataUrl}
                      alt="Fabric macro"
                      className="w-8 h-10 rounded object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-lg ft-wash flex items-center justify-center shrink-0">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <span className="truncate font-medium">
                    {detailPhoto
                      ? pick(locale, { en: 'Macro ✓', es: 'Macro ✓', zh: '面料微距 ✓' })
                      : pick(locale, { en: '+ Fabric Macro', es: '+ Macro Tejido', zh: '+ 面料微距' })}
                  </span>
                </button>
              </div>

              {optimized && (
                <div className="px-3 py-2 rounded-xl ft-card space-y-2 text-[10.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[var(--signal-sage)] inline-flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      {optimized.sizeKb} KB
                    </span>
                    {extractedPalette && (
                      <span className="flex items-center gap-1">
                        {extractedPalette.map((sw) => (
                          <span
                            key={sw.hex}
                            className="w-3.5 h-3.5 rounded-full ring-1 ring-current/15"
                            style={{ backgroundColor: sw.hex }}
                            title={`${sw.nameEn} (${sw.hex})`}
                          />
                        ))}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={cuttingOut}
                    onClick={() => void handleToggleCutout()}
                    className={`w-full py-1.5 rounded-full text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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
                        ? pick(locale, { en: 'Undo 2D Cutout', es: 'Deshacer Recorte', zh: '恢复原背景' })
                        : pick(locale, {
                            en: 'Studio Cutout (Clean BG)',
                            es: 'Limpiar Fondo 2D',
                            zh: '一键净底抠图',
                          })}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div className="sm:col-span-7 space-y-3.5">
              <div>
                <label className="block font-mono-tech text-[10px] uppercase ft-muted mb-1">
                  {pick(locale, {
                    en: 'PIECE TITLE (AUTO-NAMED IF BLANK)',
                    es: 'TÍTULO DE PRENDA (OPCIONAL)',
                    zh: '作品名称（留空可自动命名）',
                  })}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={pick(locale, {
                    en: 'e.g. Kyoto Rain-Washed Linen Trench',
                    es: 'ej. Gabardina de Lino Lavado',
                    zh: '如：京都雨洗亚麻解构风衣',
                  })}
                  className="w-full px-4 py-2.5 rounded-2xl ft-card text-sm focus:outline-none focus:ring-2 focus:ring-[var(--pill-active-ring)]"
                />
              </div>

              <div>
                <label className="block font-mono-tech text-[10px] uppercase ft-muted mb-1">
                  {pick(locale, {
                    en: 'DESIGNER VOICE NOTE / BEHIND THE SEAM',
                    es: 'NOTA DE VOZ / HISTORIA',
                    zh: '设计师灵感与工艺手记',
                  })}
                </label>
                <textarea
                  rows={2}
                  value={voiceNote}
                  onChange={(e) => setVoiceNote(e.target.value)}
                  placeholder={pick(locale, {
                    en: 'Describe the drape, movement, or craft story behind this silhouette…',
                    es: 'Describe la caída, el tejido o la inspiración…',
                    zh: '写下这件衣服的面料垂感、剪裁初衷或适合的穿着场景…',
                  })}
                  className="w-full px-4 py-2.5 rounded-2xl ft-card text-xs focus:outline-none focus:ring-2 focus:ring-[var(--pill-active-ring)]"
                />
              </div>

              <div>
                <label className="block font-mono-tech text-[10px] uppercase ft-muted mb-1 inline-flex items-center gap-1">
                  <Link2 className="w-3 h-3" />
                  <span>
                    {pick(locale, {
                      en: 'OR IMAGE URL (OPTIONAL)',
                      es: 'O URL DE IMAGEN (OPCIONAL)',
                      zh: '或粘贴外部图片 URL（可选）',
                    })}
                  </span>
                </label>
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => {
                    setImageUrlInput(e.target.value);
                    if (e.target.value.trim()) {
                      setOptimized(null);
                      setCutoutUrl(null);
                    }
                  }}
                  placeholder="https://cdn.yourstudio.com/look-01.jpg"
                  className="w-full px-4 py-2 rounded-2xl ft-card text-xs focus:outline-none"
                />
              </div>

              {/* Category & Length Pills */}
              <div className="space-y-2">
                <span className="block font-mono-tech text-[10px] uppercase ft-muted">
                  {pick(locale, { en: 'SILHOUETTE & LENGTH', es: 'SILUETA Y LARGO', zh: '品类与衣长' })}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                        category === c.id ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {pick(locale, { en: c.en, es: c.es, zh: c.zh })}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LENGTHS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLength(l.id)}
                      className={`px-3 py-1 rounded-full text-[11px] cursor-pointer ${
                        length === l.id ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {pick(locale, { en: l.en, es: l.es, zh: l.zh })}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editorial Issue Submission Tag */}
              <div className="space-y-1.5">
                <span className="block font-mono-tech text-[10px] uppercase ft-muted">
                  {pick(locale, {
                    en: 'SUBMIT TO EDITORIAL ISSUE DROP (OPTIONAL)',
                    es: 'ENVIAR A EDICIÓN EDITORIAL (OPCIONAL)',
                    zh: '投稿至当期策展特辑（可选）',
                  })}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {EDITORIAL_ISSUES.map((iss) => (
                    <button
                      key={iss.id}
                      type="button"
                      onClick={() =>
                        setEditorialIssue((cur) => (cur === iss.id ? '' : iss.id))
                      }
                      className={`px-2.5 py-1 rounded-full text-[10.5px] cursor-pointer ${
                        editorialIssue === iss.id ? 'ft-pill-active' : 'ft-pill'
                      }`}
                    >
                      {pick(locale, { en: iss.badgeEn, es: iss.badgeEs, zh: iss.badgeZh })}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fabric Weight GSM */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="ft-secondary">
                    {pick(locale, { en: 'Fabric Weight', es: 'Peso del Tejido', zh: '面料克重' })}
                  </span>
                  <span className="font-mono-tech font-medium">{weightGsm} gsm</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={560}
                  step={10}
                  value={weightGsm}
                  onChange={(e) => setWeightGsm(Number(e.target.value))}
                  className="atelier-slider"
                />
              </div>
            </div>
          </div>

          {error && <p className="text-xs text-[var(--signal-vermilion)]">{error}</p>}

          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-[11px] ft-muted inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>
                {pick(locale, {
                  en: `Publishes as ${defaultHandle} · Free tier up to 12 looks`,
                  es: `Se publica como ${defaultHandle} · Gratis hasta 12 looks`,
                  zh: `将以 ${defaultHandle} 发布 · 免费档上限 12 款`,
                })}
              </span>
            </span>

            <button
              type="submit"
              disabled={submitting || optimizing}
              className="px-6 py-2.5 rounded-full ft-btn-primary disabled:opacity-35 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {pick(locale, {
                  en: 'Publish Studio Piece',
                  es: 'Publicar Prenda',
                  zh: '发布到我的工作室',
                })}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};
