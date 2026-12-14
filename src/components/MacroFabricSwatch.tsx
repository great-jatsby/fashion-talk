import React, { useId } from 'react';
import { FabricTexture } from '../types/fashion';

interface MacroFabricSwatchProps {
  texture: FabricTexture;
  primaryHex: string;
  secondaryHex: string;
  accentHex?: string;
  className?: string;
}

/**
 * Tactile macro textile swatch preview rendered procedurally in SVG.
 * Gives designers real visual handfeel cues (silk ripple, denim twill, ripstop grid,
 * merino weave, cashmere rib, organza translucency, leather grain).
 */
export const MacroFabricSwatch: React.FC<MacroFabricSwatchProps> = ({
  texture,
  primaryHex,
  secondaryHex,
  accentHex = '#C83E2B',
  className = 'w-12 h-12',
}) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 64 64"
      className={`border border-[#141413]/25 shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primaryHex} />
          <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.88" />
        </linearGradient>

        {texture === 'denim' && (
          <pattern id={`${uid}-pat`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.6" />
            <line x1="4" y1="0" x2="4" y2="8" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.2" />
          </pattern>
        )}

        {texture === 'techwear' && (
          <pattern id={`${uid}-pat`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 8 0 L 0 0 0 8" fill="none" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.9" />
            <circle cx="0" cy="0" r="0.8" fill={accentHex} fillOpacity="0.45" />
          </pattern>
        )}

        {texture === 'knit' && (
          <pattern id={`${uid}-pat`} width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 0 5 L 5 10 L 10 5" fill="none" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="1.3" />
            <path d="M 0 0 L 5 5 L 10 0" fill="none" stroke="#000000" strokeOpacity="0.18" strokeWidth="1" />
          </pattern>
        )}

        {(texture === 'wool' || texture === 'linen') && (
          <pattern id={`${uid}-pat`} width="6" height="6" patternUnits="userSpaceOnUse">
            <line x1="0" y1="2" x2="6" y2="2" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="0.8" />
            <line x1="3" y1="0" x2="3" y2="6" stroke="#000000" strokeOpacity="0.16" strokeWidth="0.8" />
          </pattern>
        )}

        {texture === 'organza' && (
          <pattern id={`${uid}-pat`} width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#FFFFFF" fillOpacity="0.15" />
            <rect x="6" y="6" width="6" height="6" fill="#FFFFFF" fillOpacity="0.15" />
          </pattern>
        )}
      </defs>

      <rect width="64" height="64" fill={`url(#${uid}-bg)`} />

      {texture === 'silk' && (
        <>
          <path d="M -8 18 Q 20 6, 40 24 T 74 20" fill="none" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="9" />
          <path d="M -6 46 Q 22 34, 42 50 T 74 44" fill="none" stroke="#000000" strokeOpacity="0.14" strokeWidth="7" />
        </>
      )}

      {texture === 'leather' && (
        <>
          <path d="M 6 12 Q 30 20, 58 8" fill="none" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="2.5" />
          <path d="M 4 36 Q 34 26, 60 40" fill="none" stroke="#000000" strokeOpacity="0.24" strokeWidth="2.2" />
          <path d="M 10 54 Q 32 48, 56 58" fill="none" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="2" />
        </>
      )}

      {texture !== 'silk' && texture !== 'leather' && (
        <rect width="64" height="64" fill={`url(#${uid}-pat)`} />
      )}
    </svg>
  );
};
