import React from 'react';

interface BrandMarkProps {
  className?: string;
  /**
   * 'bare' (default in masthead): Frameless sculpted silk coat-lapel emblem with transparent alpha.
   * 'badge': Warm alabaster silk woven-label squircle matching PWA & browser tab icons 1:1.
   */
  variant?: 'bare' | 'badge';
}

/**
 * Bespoke FASHION TALK Silk Shawl-Collar Maison Emblem —
 * Sculptural draped coat collar crossing lapel with terracotta couture bar-tack stitch.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-7 h-7',
  variant = 'bare',
}) => {
  if (variant === 'badge') {
    return (
      <img
        src="/icons/icon-192.png"
        alt=""
        aria-hidden="true"
        className={`${className} rounded-[8px] object-contain shadow-[0_2px_8px_rgba(17,17,17,0.08)]`}
      />
    );
  }

  return (
    <img
      src="/icons/brand-mark.png"
      alt=""
      aria-hidden="true"
      className={`${className} object-contain`}
    />
  );
};
