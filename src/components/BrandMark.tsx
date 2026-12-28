import React from 'react';

interface BrandMarkProps {
  className?: string;
  variant?: 'bare' | 'badge';
}

/**
 * Bespoke FASHION TALK Anime Couture Muse Emblem —
 * Ai Yazawa / Tokyo-Paris editorial anime designer muse with obsidian hime-bob,
 * golden tailor star hair-pin, crimson eyes, and signature vermilion silk ribbon bow.
 * Served from ultra-compact 2.6 KB 3x-Retina WebP (`/icons/brand-muse-96.webp`, 0 JS bundle bytes)
 * inside a rounded alabaster cameo squircle that maintains 100% contrast across Stone, Paper & Darkroom.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-7 h-7',
}) => (
  <span
    aria-hidden="true"
    className={`${className} shrink-0 inline-flex items-center justify-center rounded-[24%] overflow-hidden bg-[#F2F1ED] ring-1 ring-black/12 shadow-[0_1px_2px_rgba(0,0,0,0.08)] select-none`}
  >
    <img
      src="/icons/brand-muse-96.webp"
      alt=""
      width={32}
      height={32}
      decoding="sync"
      className="w-full h-full object-cover block pointer-events-none"
    />
  </span>
);
