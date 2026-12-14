import React, { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { Loader2, MoveHorizontal } from 'lucide-react';
import { pick } from '../data/i18n';
import { resolveArtDirectionVisual } from '../engine/visualDirector';
import { FashionDesign, Locale } from '../types/fashion';
import { GarmentImage } from './GarmentImage';

const GarmentIllustration = lazy(() =>
  import('./GarmentIllustration').then((m) => ({ default: m.GarmentIllustration })),
);

interface BeforeAfterSliderProps {
  originalLook: FashionDesign;
  currentLook: FashionDesign;
  versionNum: number;
  locale: Locale;
}

/**
 * V1.1 Zero-Cost Interactive Before -> After Split Comparison Curtain:
 * Lets users glide smoothly across v1 Original (left) vs v2+ Iteration (right),
 * supporting either the updated tonal/custom photo or the live-updated Flat Sketch!
 */
export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  originalLook,
  currentLook,
  versionNum,
  locale,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [dragging, setDragging] = useState(false);

  const hasCustomNewPhoto = Boolean(
    currentLook.customImageUrl && currentLook.customImageUrl !== originalLook.customImageUrl,
  );
  const [afterMode, setAfterMode] = useState<'photo' | 'sketch'>(
    hasCustomNewPhoto ? 'photo' : 'sketch',
  );

  const origVisual = resolveArtDirectionVisual(originalLook);
  const curVisual = resolveArtDirectionVisual(currentLook);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(8, Math.min(92, Math.round(pct * 10) / 10)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full h-full select-none touch-none cursor-ew-resize overflow-hidden bg-[#FAF9F7]"
    >
      {/* RIGHT LAYER (Full base): AFTER — Your v2+ Iteration */}
      <div className="absolute inset-0">
        {afterMode === 'photo' ? (
          <>
            <GarmentImage
              src={curVisual.imageUrl}
              alt="Updated iteration preview"
              primaryHex={currentLook.dna.palette[0]?.hex}
              secondaryHex={currentLook.dna.palette[1]?.hex}
              cssFilter={curVisual.cssFilter}
              eager={true}
            />
            {curVisual.tintOpacity > 0 && (
              <div
                className="absolute inset-0 pointer-events-none mix-blend-soft-light"
                style={{ backgroundColor: curVisual.tintColor, opacity: Math.min(0.42, curVisual.tintOpacity + 0.1) }}
              />
            )}
          </>
        ) : (
          <div className="w-full h-full bg-[#FAF9F7] px-6 pt-12 pb-16 flex items-center justify-center">
            <Suspense fallback={<Loader2 className="w-5 h-5 animate-spin text-[#8A867E]" />}>
              <GarmentIllustration dna={currentLook.dna} view="front" />
            </Suspense>
          </div>
        )}
      </div>

      {/* LEFT LAYER (Clipped by splitPct): BEFORE — v1 Original */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
      >
        <GarmentImage
          src={origVisual.imageUrl}
          alt="Original v1 garment"
          primaryHex={originalLook.dna.palette[0]?.hex}
          secondaryHex={originalLook.dna.palette[1]?.hex}
          cssFilter={origVisual.cssFilter}
          eager={true}
        />
      </div>

      {/* Top Labels + Right Mode Switch */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2.5 py-1 rounded-full bg-[#111111]/78 backdrop-blur-md text-white text-[10.5px] font-medium">
          {pick(locale, { en: 'v1 Original', es: 'v1 Original', zh: 'v1 原版' })}
        </span>

        <div className="pointer-events-auto inline-flex items-center gap-1 p-0.5 rounded-full bg-white/92 backdrop-blur-md shadow-xs text-[10.5px]">
          <button
            type="button"
            onClick={() => setAfterMode('sketch')}
            className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
              afterMode === 'sketch'
                ? 'bg-[#111111] text-white font-medium'
                : 'text-[#5C5954] hover:text-[#111111]'
            }`}
          >
            {pick(locale, {
              en: `v${versionNum} Sketch`,
              es: `v${versionNum} Boceto`,
              zh: `v${versionNum} 线稿`,
            })}
          </button>
          <button
            type="button"
            onClick={() => setAfterMode('photo')}
            className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
              afterMode === 'photo'
                ? 'bg-[#111111] text-white font-medium'
                : 'text-[#5C5954] hover:text-[#111111]'
            }`}
          >
            {pick(locale, {
              en: hasCustomNewPhoto ? `v${versionNum} Photo` : `v${versionNum} Tone`,
              es: hasCustomNewPhoto ? `v${versionNum} Foto` : `v${versionNum} Tono`,
              zh: hasCustomNewPhoto ? `v${versionNum} 实拍` : `v${versionNum} 调色`,
            })}
          </button>
        </div>
      </div>

      {/* Luxury Hairline Divider + Drag Handle */}
      <div
        className="absolute top-0 bottom-0 z-20 pointer-events-none"
        style={{ left: `${splitPct}%` }}
      >
        <div className="w-[1.5px] h-full bg-white shadow-[0_0_12px_rgba(17,17,17,0.45)] -translate-x-1/2" />
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-[#111111] shadow-[0_8px_24px_rgba(17,17,17,0.28)] flex items-center justify-center ring-1 ring-black/10">
          <MoveHorizontal className="w-4 h-4" />
        </div>
      </div>

      {/* Keyboard-Accessible Invisible Slider Overlay */}
      <input
        type="range"
        min={8}
        max={92}
        value={Math.round(splitPct)}
        onChange={(e) => setSplitPct(Number(e.target.value))}
        aria-label={pick(locale, {
          en: 'Compare original and updated version',
          es: 'Comparar original y versión editada',
          zh: '拖动对比原版与改款版本',
        })}
        className="sr-only"
      />
    </div>
  );
};
