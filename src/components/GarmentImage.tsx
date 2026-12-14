import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';

interface GarmentImageProps {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  primaryHex?: string;
  secondaryHex?: string;
  label?: string;
  cssFilter?: string;
  className?: string;
  eager?: boolean;
}

/**
 * V1.2 Fault-Tolerant Editorial Image Component:
 * - Immediate memory-cache detection (`img.complete && img.naturalWidth > 0`) so already-cached
 *   eager stage photos render on frame 0 with zero stuck skeleton or race condition
 * - Smooth neutral gallery shimmer while network-decoding, fading in cleanly with zero layout jump
 * - 3-stage automatic recovery chain:
 *   1. Primary `src` (e.g. fast thumbnail or custom studio photo)
 *   2. `fallbackSrc` (e.g. full-res `/looks/...` or matched studio reference shoot)
 *   3. Zero-network inline Couture Silhouette Monogram Plate in the garment's real dye palette
 * Guarantees users NEVER see a broken image icon or blank box on web or mobile!
 */
export const GarmentImage: React.FC<GarmentImageProps> = ({
  src,
  fallbackSrc,
  alt,
  primaryHex = '#2A3B3C',
  secondaryHex = '#D8CEBE',
  label,
  cssFilter,
  className = 'w-full h-full object-cover object-top',
  eager = false,
}) => {
  const autoFullFallback =
    !fallbackSrc && src?.startsWith('/looks/thumbs/')
      ? `/looks/${src.slice('/looks/thumbs/'.length)}`
      : fallbackSrc;

  const sourceKey = `${src ?? ''}||${autoFullFallback ?? ''}`;
  const [trackedKey, setTrackedKey] = useState(sourceKey);
  const [stage, setStage] = useState<'primary' | 'fallback' | 'plate'>(() =>
    src ? 'primary' : autoFullFallback ? 'fallback' : 'plate',
  );
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Render-time derived reset ONLY when props actually change (never clobbers synchronous onLoad on mount!)
  if (trackedKey !== sourceKey) {
    setTrackedKey(sourceKey);
    setStage(src ? 'primary' : autoFullFallback ? 'fallback' : 'plate');
    setLoaded(false);
  }

  const activeUrl =
    stage === 'primary' ? src : stage === 'fallback' ? autoFullFallback : null;

  const advanceOnError = useCallback(() => {
    setStage((curStage) => {
      if (curStage === 'primary' && autoFullFallback && autoFullFallback !== src) {
        setLoaded(false);
        return 'fallback';
      }
      setLoaded(true);
      return 'plate';
    });
  }, [autoFullFallback, src]);

  // Synchronously detect already-cached images (Blink/WebKit memory cache) before paint!
  useLayoutEffect(() => {
    const el = imgRef.current;
    if (!el || !activeUrl) return;
    if (el.complete) {
      if (el.naturalWidth > 0) {
        setLoaded(true);
      } else {
        advanceOnError();
      }
    }
  }, [activeUrl, advanceOnError]);

  if (stage === 'plate' || !activeUrl) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-between p-5 select-none"
        style={{
          background: `linear-gradient(160deg, ${primaryHex}22 0%, ${secondaryHex}30 100%)`,
        }}
        role="img"
        aria-label={alt}
      >
        <div className="w-full flex items-center justify-between opacity-65">
          <span className="text-[10px] font-medium tracking-[0.18em] uppercase">
            FASHION TALK
          </span>
          <span className="flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-full ring-1 ring-current/20"
              style={{ backgroundColor: primaryHex }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full ring-1 ring-current/20"
              style={{ backgroundColor: secondaryHex }}
            />
          </span>
        </div>

        {/* Minimalist Vector Couture Dress-Form Silhouette */}
        <svg
          viewBox="0 0 120 180"
          className="w-24 h-36 opacity-85"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M46 22 L60 16 L74 22 L92 38 L84 66 L76 62 L82 154 L38 154 L44 62 L36 66 L28 38 Z"
            fill={primaryHex}
            fillOpacity="0.82"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.5"
          />
          <line
            x1="60"
            y1="16"
            x2="60"
            y2="154"
            stroke="#FFFFFF"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
        </svg>

        <p className="text-[11px] font-medium text-center line-clamp-2 opacity-80">
          {label || alt}
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      {!loaded && (
        <div
          className="absolute inset-0 animate-pulse"
          style={{ backgroundColor: 'var(--ft-skeleton, #E6E4DE)' }}
          aria-hidden="true"
        />
      )}
      <img
        ref={imgRef}
        src={activeUrl}
        alt={alt}
        style={cssFilter && cssFilter !== 'none' ? { filter: cssFilter } : undefined}
        onLoad={() => setLoaded(true)}
        onError={advanceOnError}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        className={`${className} transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
