import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Bespoke 1.5px-stroke Haute-Couture Atelier Vector Icon Suite:
 * Eliminates generic SaaS/OS clipart (Safari compasses, DMV ID cards, Excel spreadsheets, Windows folders)
 * so every icon belongs to a cohesive Paris/Milan/Tokyo fashion monograph visual system.
 */

/** Asymmetric editorial lookbook spread (Explore) */
export const LookbookGridIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <rect
      x="2.5"
      y="2.75"
      width="6.5"
      height="14.5"
      rx="1.6"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <rect
      x="11.25"
      y="2.75"
      width="6.25"
      height="6.25"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <rect
      x="11.25"
      y="11"
      width="6.25"
      height="6.25"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

/** Stitched woven couture neck label with 4 corner bar-tacks (Studios / Calling Card) */
export const WovenLabelIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <rect
      x="2.25"
      y="4.5"
      width="15.5"
      height="11"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <line x1="6" y1="8.75" x2="14" y2="8.75" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="7.5" y1="11.5" x2="12.5" y2="11.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeOpacity="0.7" />
    <circle cx="4.3" cy="6.5" r="0.65" fill="currentColor" />
    <circle cx="15.7" cy="6.5" r="0.65" fill="currentColor" />
    <circle cx="4.3" cy="13.5" r="0.65" fill="currentColor" />
    <circle cx="15.7" cy="13.5" r="0.65" fill="currentColor" />
  </svg>
);

/** Sculpted wooden atelier coat hanger (My Designs / Saved Wardrobe) */
export const CoatHangerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <path
      d="M8.4 5.1A1.75 1.75 0 1 1 11.3 6.4C10.6 7 10 7.4 10 8.3V9.1"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M10 9.1L2.6 13.7C1.9 14.1 2.2 15.2 3 15.2H17C17.8 15.2 18.1 14.1 17.4 13.7L10 9.1Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

/** Precision tailor's hem-gauge tape (Store Fit Check / Proportion Verdict) */
export const TailorRuleIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <rect
      x="2.25"
      y="6.25"
      width="15.5"
      height="7.5"
      rx="1.8"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <line x1="6" y1="6.5" x2="6" y2="10.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    <line x1="10" y1="6.5" x2="10" y2="11.3" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    <line x1="14" y1="6.5" x2="14" y2="10.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

/** Three layered 3:4 garment lookbook plates (3-Piece City Capsule) */
export const CapsuleTriptychIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <rect
      x="2.25"
      y="4.25"
      width="5"
      height="11.5"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeOpacity="0.72"
    />
    <rect
      x="7.5"
      y="3"
      width="5"
      height="14"
      rx="1.3"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <rect
      x="12.75"
      y="4.25"
      width="5"
      height="11.5"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeOpacity="0.72"
    />
  </svg>
);

/** Bodice pattern block with waist dart & grainline (.DXF CAD & Cut-Sheet) */
export const PatternBlockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <path
      d="M6.2 3L9.8 4.4H10.2L13.8 3L16.4 5.5C15.1 7.3 14.6 9.3 15.2 16.8H4.8C5.4 9.3 4.9 7.3 3.6 5.5L6.2 3Z"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <line
      x1="10"
      y1="6.5"
      x2="10"
      y2="14.5"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeDasharray="1.8 1.6"
      strokeLinecap="round"
    />
  </svg>
);
