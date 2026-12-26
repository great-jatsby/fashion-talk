import React from 'react';

interface BrandMarkProps {
  className?: string;
  /**
   * 'bare' (default in masthead): Pure inline vector Stockman Paris Couture Dressmaker's Bust
   *   adapting natively to currentColor + --signal-vermilion (0 HTTP requests, sharp at every DPR).
   * 'badge': Warm alabaster woven-label squircle matching PWA & iOS home-screen icons 1:1.
   */
  variant?: 'bare' | 'badge';
}

/**
 * Bespoke FASHION TALK Stockman Paris Couture Dressmaker's Bust Emblem —
 * Slender tailored shoulders, dual curved princess seams, terracotta couture waist-tape,
 * and Stockman finial crown. Zero diagonal slash, zero ribbon ambiguity.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-7 h-7',
  variant = 'bare',
}) => {
  if (variant === 'badge') {
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={`${className} shrink-0`}
      >
        <rect width="32" height="32" rx="7.5" fill="#F4F2EC" />
        <rect
          x="0.75"
          y="0.75"
          width="30.5"
          height="30.5"
          rx="6.8"
          stroke="#18181A"
          strokeOpacity="0.11"
          strokeWidth="0.6"
        />
        {/* Stockman Neck Finial Jewel & Stand */}
        <circle cx="16" cy="4.7" r="1.15" fill="#B54332" />
        <path
          d="M14.1 6.8C14.8 6.35 17.2 6.35 17.9 6.8L22.6 9.1C21.5 11.1 20.1 13.1 19.6 15.5C19.2 17.2 21.1 20.2 22.1 22.7C19.1 23.85 12.9 23.85 9.9 22.7C10.9 20.2 12.8 17.2 12.4 15.5C11.9 13.1 10.5 11.1 9.4 9.1L14.1 6.8Z"
          fill="#18181A"
          fillOpacity="0.055"
          stroke="#18181A"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Couture Princess Seams & Center Plumb Axis */}
        <path
          d="M12.3 8.1C13.6 11.6 13.9 14.3 13.7 15.7C13.4 18 12.4 20.6 11.8 23.1"
          stroke="#18181A"
          strokeOpacity="0.48"
          strokeWidth="0.85"
          strokeLinecap="round"
        />
        <path
          d="M19.7 8.1C18.4 11.6 18.1 14.3 18.3 15.7C18.6 18 19.6 20.6 20.2 23.1"
          stroke="#18181A"
          strokeOpacity="0.48"
          strokeWidth="0.85"
          strokeLinecap="round"
        />
        <line x1="16" y1="6.7" x2="16" y2="27.3" stroke="#18181A" strokeWidth="1.05" strokeLinecap="round" />
        <line x1="13.2" y1="27.3" x2="18.8" y2="27.3" stroke="#18181A" strokeWidth="1.3" strokeLinecap="round" />
        {/* Terracotta Couture Waist-Tape */}
        <path
          d="M12.4 15.6Q16 16.45 19.6 15.6"
          stroke="#B54332"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 text-[var(--ink)]`}
    >
      {/* Stockman Neck Finial Jewel */}
      <circle cx="14" cy="2.9" r="1.2" fill="var(--signal-vermilion)" />
      {/* Slender Couture Dressmaker Bust */}
      <path
        d="M12 5.1C12.8 4.65 15.2 4.65 16 5.1L21 7.6C19.8 9.8 18.3 11.9 17.8 14.5C17.4 16.3 19.4 19.5 20.5 22.2C17.3 23.4 10.7 23.4 7.5 22.2C8.6 19.5 10.6 16.3 10.2 14.5C9.7 11.9 8.2 9.8 7 7.6L12 5.1Z"
        fill="currentColor"
        fillOpacity="0.06"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Curved Couture Princess Seams */}
      <path
        d="M10.1 6.5C11.5 10.3 11.8 13.1 11.6 14.7C11.3 17.1 10.2 19.9 9.5 22.6"
        stroke="currentColor"
        strokeOpacity="0.48"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <path
        d="M17.9 6.5C16.5 10.3 16.2 13.1 16.4 14.7C16.7 17.1 17.8 19.9 18.5 22.6"
        stroke="currentColor"
        strokeOpacity="0.48"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      {/* Center Plumb Stand */}
      <line
        x1="14"
        y1="5"
        x2="14"
        y2="25.7"
        stroke="currentColor"
        strokeOpacity="0.8"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <line
        x1="11.1"
        y1="25.7"
        x2="16.9"
        y2="25.7"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      {/* Terracotta Couture Waist-Tape */}
      <path
        d="M10.2 14.6Q14 15.5 17.8 14.6"
        stroke="var(--signal-vermilion)"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
};
