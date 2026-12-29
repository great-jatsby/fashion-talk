import React, { useId } from 'react';

interface BrandMarkProps {
  className?: string;
  variant?: 'bare' | 'badge';
}

/**
 * Animated FASHION TALK Couture Silk-Spool & Needle Dots-Muse Emblem (`<BrandMark>`):
 * - Gender-neutral, non-human atelier tool muse composed of real haute-couture elements:
 *   champagne-gold flanged silk spool, vermilion wound silk sash, gleaming sewing needle
 *   with continuous silk thread passing through the needle eye, golden 4-point muse star,
 *   and 3 rhythmic pattern-grading dots.
 * - Pure inline vector SVG (0 HTTP requests, infinite Retina sharpness) with subtle living
 *   CSS micro-animations (floating spool breath, natural eye-blink, star twinkle & dot pulse,
 *   automatically disabled under `prefers-reduced-motion: reduce`).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `ft-bg-${uid}`;
  const goldId = `ft-gold-${uid}`;
  const silkId = `ft-silk-${uid}`;
  const redId = `ft-red-${uid}`;

  return (
    <span
      aria-hidden="true"
      className={`${className} ft-brand-muse shrink-0 inline-flex items-center justify-center select-none`}
    >
      <svg
        viewBox="0 0 512 512"
        className="w-full h-full block overflow-visible"
        focusable="false"
      >
        <defs>
          <radialGradient id={bgId} cx="46%" cy="36%" r="68%">
            <stop offset="0%" stopColor="#26242C" />
            <stop offset="100%" stopColor="#141317" />
          </radialGradient>
          <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0%" stopColor="#F6D794" />
            <stop offset="52%" stopColor="#E6B25B" />
            <stop offset="100%" stopColor="#C68E39" />
          </linearGradient>
          <linearGradient id={silkId} x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0%" stopColor="#FFFDF9" />
            <stop offset="65%" stopColor="#F4EDE1" />
            <stop offset="100%" stopColor="#DDD2C0" />
          </linearGradient>
          <linearGradient id={redId} x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0%" stopColor="#F06652" />
            <stop offset="100%" stopColor="#C94230" />
          </linearGradient>
        </defs>

        <rect x="12" y="12" width="488" height="488" rx="118" fill={`url(#${bgId})`} />
        <rect
          x="24"
          y="24"
          width="464"
          height="464"
          rx="108"
          fill="none"
          stroke="#FAF7F0"
          strokeOpacity="0.18"
          strokeWidth="6"
        />

        {/* Animated Spool + Sewing Needle Core */}
        <g className="ft-muse-spool">
          <path
            d="M148 296 C92 302 82 230 128 202"
            fill="none"
            stroke="#E05A47"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M326 280 C394 276 444 198 390 128"
            fill="none"
            stroke="#E05A47"
            strokeWidth="16"
            strokeLinecap="round"
          />

          <rect x="208" y="92" width="56" height="24" rx="10" fill="#D49D45" />
          <rect x="124" y="112" width="224" height="38" rx="19" fill={`url(#${goldId})`} />
          <rect x="146" y="146" width="180" height="214" rx="24" fill={`url(#${silkId})`} />

          <path d="M146 266 L326 244 L326 318 L146 338 Z" fill={`url(#${redId})`} />
          <line
            x1="158"
            y1="288"
            x2="314"
            y2="269"
            stroke="#FFE0D8"
            strokeOpacity="0.5"
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Blinking Atelier Muse Dot-Eyes */}
          <g className="ft-muse-eyes">
            <ellipse cx="206" cy="206" rx="12.5" ry="16.5" fill="#16151A" />
            <ellipse cx="266" cy="206" rx="12.5" ry="16.5" fill="#16151A" />
            <circle cx="210" cy="200" r="4" fill="#FFFFFF" />
            <circle cx="270" cy="200" r="4" fill="#FFFFFF" />
          </g>

          <rect x="124" y="356" width="224" height="38" rx="19" fill={`url(#${goldId})`} />

          {/* Gleaming Couture Sewing Needle */}
          <line
            x1="392"
            y1="98"
            x2="354"
            y2="394"
            stroke="#FAF7F0"
            strokeWidth="14.5"
            strokeLinecap="round"
          />
          <path
            d="M388 126 C370 116 360 96 368 82"
            fill="none"
            stroke="#F06652"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </g>

        {/* Orbiting Golden Muse Star & Rhythmic Pattern Dots */}
        <path
          className="ft-muse-star"
          d="M108 76 L118 101 L143 111 L118 121 L108 146 L98 121 L73 111 L98 101 Z"
          fill="#EBB963"
        />
        <circle className="ft-muse-dot-1" cx="96" cy="362" r="14" fill="#E05A47" />
        <circle className="ft-muse-dot-2" cx="144" cy="422" r="10" fill="#FAF7F0" fillOpacity="0.9" />
        <circle className="ft-muse-dot-3" cx="420" cy="344" r="14.5" fill="#EBB963" />
      </svg>
    </span>
  );
};
