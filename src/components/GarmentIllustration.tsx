import React, { useId } from 'react';
import { BackdropMood, GarmentDNA, Locale } from '../types/fashion';

export type GarmentViewSide = 'front' | 'back';
export type AnatomyZone = 'collar' | 'sleeves' | 'silhouette' | 'fabric' | 'details';

interface GeometrySpec {
  shoulderW: number;
  waistW: number;
  hemW: number;
  topY: number;
  waistY: number;
  hemY: number;
  sleeveWidth: number;
  sleeveEndY: number;
  sleeveFlare: number;
  isDress: boolean;
  isSleeveless: boolean;
  asymmetricDrop: number;
}

function computeGeometry(dna: GarmentDNA): GeometrySpec {
  const isDress = dna.category === 'dress';
  const isSleeveless = dna.sleeves === 'sleeveless' || dna.category === 'vest';

  let shoulderW = 66;
  let waistW = 54;
  let hemW = 70;

  if (dna.silhouette === 'oversized') {
    shoulderW = 78;
    waistW = 72;
    hemW = 86;
  } else if (dna.silhouette === 'architectural') {
    shoulderW = 84;
    waistW = 49;
    hemW = 76;
  } else if (dna.silhouette === 'tailored') {
    shoulderW = 64;
    waistW = 46;
    hemW = 62;
  } else if (dna.silhouette === 'draped') {
    shoulderW = 68;
    waistW = 60;
    hemW = 94;
  } else if (dna.silhouette === 'cropped') {
    shoulderW = 72;
    waistW = 60;
    hemW = 62;
  }

  if (isDress) {
    shoulderW = Math.min(shoulderW, 56);
    waistW = 43;
    hemW = dna.silhouette === 'draped' ? 106 : 92;
  }

  const topY = 92;
  const waistY = 206;
  let hemY = 305;
  if (dna.length === 'cropped' || dna.silhouette === 'cropped') {
    hemY = 236;
  } else if (dna.length === 'hip') {
    hemY = 282;
  } else if (dna.length === 'midi') {
    hemY = 354;
  } else if (dna.length === 'maxi') {
    hemY = 408;
  }
  if (isDress) {
    hemY = Math.max(hemY, 396);
  }

  let sleeveWidth = 28;
  let sleeveEndY = 258;
  let sleeveFlare = 0;

  if (dna.sleeves === 'wide') {
    sleeveWidth = 39;
    sleeveEndY = 266;
    sleeveFlare = 13;
  } else if (dna.sleeves === 'bell') {
    sleeveWidth = 26;
    sleeveEndY = 268;
    sleeveFlare = 25;
  } else if (dna.sleeves === 'structured') {
    sleeveWidth = 30;
    sleeveEndY = 258;
    sleeveFlare = -4;
  } else if (dna.sleeves === 'raglan') {
    sleeveWidth = 34;
    sleeveEndY = 262;
    sleeveFlare = 4;
  } else if (dna.sleeves === 'fitted') {
    sleeveWidth = 21;
    sleeveEndY = 256;
    sleeveFlare = -5;
  }

  const asymmetricDrop = dna.details.includes('asymmetric-hem') ? 26 : 0;

  return {
    shoulderW,
    waistW,
    hemW,
    topY,
    waistY,
    hemY,
    sleeveWidth,
    sleeveEndY,
    sleeveFlare,
    isDress,
    isSleeveless,
    asymmetricDrop,
  };
}

function getContrastInk(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#F6F3EC';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#1B1A18' : '#F4F0E6';
}

export function getBackdropThemeColors(mood: BackdropMood = 'paper') {
  if (mood === 'midnight') {
    return {
      bgClass: 'bg-[#111110] atelier-grid-dark',
      canvasBg: '#111110',
      guideInk: '#F6F3EC',
      specText: '#CFC9BD',
      strokeInk: '#EAE4D7',
      haloOpacity: 0.28,
      cutoutFill: '#111110',
    };
  }
  if (mood === 'concrete') {
    return {
      bgClass: 'bg-[#E5E4E0] atelier-grid',
      canvasBg: '#E5E4E0',
      guideInk: '#1F1F1E',
      specText: '#494A48',
      strokeInk: '#191918',
      haloOpacity: 0.18,
      cutoutFill: '#E5E4E0',
    };
  }
  return {
    bgClass: 'bg-[#EFEAE0]/70 atelier-grid',
    canvasBg: '#EFEAE0',
    guideInk: '#141413',
    specText: '#4A4740',
    strokeInk: '#1A1917',
    haloOpacity: 0.15,
    cutoutFill: '#F6F3EC',
  };
}

export function buildGarmentSvgMarkup(
  dna: GarmentDNA,
  uid = 'ft',
  options?: { showSpecs?: boolean; backdropMood?: BackdropMood; view?: GarmentViewSide },
): string {
  const showSpecs = options?.showSpecs ?? true;
  const mood = options?.backdropMood ?? 'paper';
  const view = options?.view ?? 'front';
  const isBack = view === 'back';
  const theme = getBackdropThemeColors(mood);
  const cx = 180;
  const g = computeGeometry(dna);

  const primary = dna.palette[0]?.hex || '#1E3A3A';
  const secondary = dna.palette[1]?.hex || '#A5B2B5';
  const accent = dna.palette[2]?.hex || '#C83E2B';
  const inkOnPrimary = getContrastInk(primary);
  const strokeInk = theme.strokeInk;

  const leftShoulderX = cx - g.shoulderW;
  const rightShoulderX = cx + g.shoulderW;
  const leftWaistX = cx - g.waistW;
  const rightWaistX = cx + g.waistW;
  const leftHemX = cx - g.hemW;
  const rightHemX = cx + g.hemW;
  const leftHemY = g.hemY;
  const rightHemY = g.hemY - g.asymmetricDrop;

  // Delicate 9-head fashion croquis figure sketch behind the garment
  const croquisFigure = `
    <g stroke="${theme.guideInk}" stroke-opacity="0.18" fill="none" stroke-linecap="round">
      <!-- Head oval & hairline -->
      <ellipse cx="${cx}" cy="34" rx="9.5" ry="12.5" stroke-width="1" />
      <path d="M ${cx - 6} 47 L ${cx - 8} 84 M ${cx + 6} 47 L ${cx + 8} 84" stroke-width="0.95" />
      <!-- Collarbone suggestion -->
      ${!isBack ? `<path d="M ${cx - 24} 95 Q ${cx} 102 ${cx + 24} 95" stroke-width="0.7" stroke-opacity="0.14" />` : ''}
      <!-- Elongated runway legs emerging below hem -->
      <path d="M ${cx - 16} ${Math.min(g.hemY - 10, 390)} L ${cx - 14} 436 L ${cx - 22} 454" stroke-width="1" />
      <path d="M ${cx + 16} ${Math.min(g.hemY - 10, 390)} L ${cx + 14} 436 L ${cx + 22} 454" stroke-width="1" />
      <path d="M ${cx - 4} ${Math.min(g.hemY - 10, 390)} L ${cx - 7} 438 M ${cx + 4} ${Math.min(g.hemY - 10, 390)} L ${cx + 7} 438" stroke-width="0.8" />
    </g>
  `;

  // Inner lining peeking slightly below hem for couture depth
  const liningPeek = `
    <path d="M ${leftHemX + 10} ${leftHemY - 4} Q ${cx} ${Math.max(leftHemY, rightHemY) + 18} ${rightHemX - 10} ${rightHemY - 4} L ${rightHemX - 14} ${rightHemY - 16} L ${leftHemX + 14} ${leftHemY - 16} Z"
      fill="${secondary}" fill-opacity="0.52" />
  `;

  // Main body path
  const bodyPath = `
    M ${cx - 24} ${g.topY - 6}
    L ${leftShoulderX} ${g.topY + 12}
    C ${leftShoulderX + 4} ${g.topY + 58}, ${leftWaistX - 2} ${g.waistY - 34}, ${leftWaistX} ${g.waistY}
    C ${leftWaistX - 4} ${(g.waistY + leftHemY) / 2}, ${leftHemX + 2} ${leftHemY - 26}, ${leftHemX} ${leftHemY}
    Q ${cx} ${Math.max(leftHemY, rightHemY) + (g.asymmetricDrop ? 4 : 12)}, ${rightHemX} ${rightHemY}
    C ${rightHemX - 2} ${rightHemY - 26}, ${rightWaistX + 4} ${(g.waistY + rightHemY) / 2}, ${rightWaistX} ${g.waistY}
    C ${rightWaistX + 2} ${g.waistY - 34}, ${rightShoulderX - 4} ${g.topY + 58}, ${rightShoulderX} ${g.topY + 12}
    L ${cx + 24} ${g.topY - 6}
    Q ${cx} ${g.topY + (isBack ? 4 : 14)}, ${cx - 24} ${g.topY - 6}
    Z
  `;

  // Sculpted interior drape fold shading & tailoring darts
  const drapeFolds = isBack
    ? `
      <!-- Back yoke / storm flap -->
      <path d="M ${leftShoulderX + 8} ${g.topY + 42} Q ${cx} ${g.topY + 56} ${rightShoulderX - 8} ${g.topY + 42}"
        fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.38" stroke-width="1.2" />
      <path d="M ${leftShoulderX + 10} ${g.topY + 45} Q ${cx} ${g.topY + 59} ${rightShoulderX - 10} ${g.topY + 45}"
        fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.22" stroke-width="0.9" stroke-dasharray="2.5 2.5" />
      <!-- Center back seam & architectural vent -->
      <line x1="${cx}" y1="${g.topY + 8}" x2="${cx}" y2="${g.hemY - 46}" stroke="${inkOnPrimary}" stroke-opacity="0.36" stroke-width="1.1" />
      <path d="M ${cx} ${g.hemY - 46} L ${cx - 6} ${g.hemY + 4} M ${cx} ${g.hemY - 46} L ${cx + 4} ${g.hemY + 4}" stroke="${inkOnPrimary}" stroke-opacity="0.45" stroke-width="1.2" />
      <!-- Back waist shaping darts -->
      <path d="M ${cx - 22} ${g.waistY - 40} Q ${cx - 26} ${g.waistY} ${cx - 20} ${g.waistY + 38}" fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.24" stroke-width="1" />
      <path d="M ${cx + 22} ${g.waistY - 40} Q ${cx + 26} ${g.waistY} ${cx + 20} ${g.waistY + 38}" fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.24" stroke-width="1" />
    `
    : `
      <path d="M ${leftShoulderX + 16} ${g.topY + 38} Q ${leftWaistX + 18} ${g.waistY - 4} ${leftHemX + 22} ${leftHemY - 18}"
        fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.18" stroke-width="1.3" />
      <path d="M ${rightShoulderX - 16} ${g.topY + 38} Q ${rightWaistX - 18} ${g.waistY - 4} ${rightHemX - 22} ${rightHemY - 18}"
        fill="none" stroke="#000000" stroke-opacity="0.16" stroke-width="1.5" />
    `;

  const leftSleeve = !g.isSleeveless
    ? `
      M ${leftShoulderX} ${g.topY + 12}
      C ${leftShoulderX - 22} ${g.topY + 46}, ${leftShoulderX - 38 - g.sleeveFlare * 0.4} ${g.sleeveEndY - 52}, ${leftShoulderX - 42 - g.sleeveFlare} ${g.sleeveEndY}
      L ${leftShoulderX - 42 + g.sleeveWidth} ${g.sleeveEndY + 8}
      C ${leftShoulderX - 18} ${g.sleeveEndY - 46}, ${leftShoulderX - 6} ${g.topY + 76}, ${leftShoulderX + 6} ${g.topY + 62}
      Z
    `
    : '';

  const rightSleeve = !g.isSleeveless
    ? `
      M ${rightShoulderX} ${g.topY + 12}
      C ${rightShoulderX + 22} ${g.topY + 46}, ${rightShoulderX + 38 + g.sleeveFlare * 0.4} ${g.sleeveEndY - 52}, ${rightShoulderX + 42 + g.sleeveFlare} ${g.sleeveEndY}
      L ${rightShoulderX + 42 - g.sleeveWidth} ${g.sleeveEndY + 8}
      C ${rightShoulderX + 18} ${g.sleeveEndY - 46}, ${rightShoulderX + 6} ${g.topY + 76}, ${rightShoulderX - 6} ${g.topY + 62}
      Z
    `
    : '';

  const cuffLines = !g.isSleeveless
    ? `
      <line x1="${leftShoulderX - 38 - g.sleeveFlare * 0.85}" y1="${g.sleeveEndY - 12}" x2="${leftShoulderX - 39 + g.sleeveWidth}" y2="${g.sleeveEndY - 4}" stroke="${inkOnPrimary}" stroke-opacity="0.36" stroke-width="1" stroke-dasharray="2.5 2.5" />
      <line x1="${rightShoulderX + 38 + g.sleeveFlare * 0.85}" y1="${g.sleeveEndY - 12}" x2="${rightShoulderX + 39 - g.sleeveWidth}" y2="${g.sleeveEndY - 4}" stroke="${inkOnPrimary}" stroke-opacity="0.36" stroke-width="1" stroke-dasharray="2.5 2.5" />
    `
    : '';

  // Texture overlay pattern
  let texturePattern = '';
  let textureFillId = '';
  if (dna.primaryTexture === 'denim') {
    textureFillId = `${uid}-denim`;
    texturePattern = `
      <pattern id="${textureFillId}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="${inkOnPrimary}" stroke-opacity="0.13" stroke-width="1.4" />
        <line x1="4" y1="0" x2="4" y2="8" stroke="${inkOnPrimary}" stroke-opacity="0.06" stroke-width="1" />
      </pattern>
    `;
  } else if (dna.primaryTexture === 'techwear') {
    textureFillId = `${uid}-tech`;
    texturePattern = `
      <pattern id="${textureFillId}" width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M 10 0 L 0 0 0 10" fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.13" stroke-width="0.7" />
      </pattern>
    `;
  } else if (dna.primaryTexture === 'wool' || dna.primaryTexture === 'linen') {
    textureFillId = `${uid}-weave`;
    texturePattern = `
      <pattern id="${textureFillId}" width="6" height="6" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="1.5" r="0.7" fill="${inkOnPrimary}" fill-opacity="0.12" />
        <circle cx="4.5" cy="4.5" r="0.6" fill="${inkOnPrimary}" fill-opacity="0.09" />
      </pattern>
    `;
  } else if (dna.primaryTexture === 'knit') {
    textureFillId = `${uid}-knit`;
    texturePattern = `
      <pattern id="${textureFillId}" width="9" height="9" patternUnits="userSpaceOnUse">
        <path d="M0 4.5 L4.5 9 L9 4.5" fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.15" stroke-width="0.9" />
      </pattern>
    `;
  }

  // Collar rendering (adapts cleanly for front vs back!)
  let collarMarkup = '';
  if (isBack) {
    if (dna.collar === 'hooded') {
      collarMarkup = `
        <path d="M ${cx - 32} ${g.topY - 2} C ${cx - 48} ${g.topY + 46}, ${cx - 24} ${g.topY + 86}, ${cx} ${g.topY + 88} C ${cx + 24} ${g.topY + 86}, ${cx + 48} ${g.topY + 46}, ${cx + 32} ${g.topY - 2} Z"
          fill="${secondary}" fill-opacity="0.88" stroke="${strokeInk}" stroke-width="1.4" />
      `;
    } else if (dna.collar === 'mandarin' || dna.collar === 'funnel') {
      const h = dna.collar === 'funnel' ? 30 : 18;
      collarMarkup = `
        <path d="M ${cx - 24} ${g.topY - 4} L ${cx - 22} ${g.topY - h} Q ${cx} ${g.topY - h + 6} ${cx + 22} ${g.topY - h} L ${cx + 24} ${g.topY - 4} Q ${cx} ${g.topY + 3} ${cx - 24} ${g.topY - 4} Z"
          fill="${primary}" stroke="${strokeInk}" stroke-width="1.5" />
      `;
    } else {
      collarMarkup = `
        <path d="M ${cx - 24} ${g.topY - 6} Q ${cx} ${g.topY + 8} ${cx + 24} ${g.topY - 6}" fill="none" stroke="${strokeInk}" stroke-width="1.7" />
      `;
    }
  } else if (dna.collar === 'mandarin') {
    collarMarkup = `
      <path d="M ${cx - 24} ${g.topY - 4} L ${cx - 21} ${g.topY - 22} Q ${cx} ${g.topY - 15} ${cx + 21} ${g.topY - 22} L ${cx + 24} ${g.topY - 4} Q ${cx} ${g.topY + 6} ${cx - 24} ${g.topY - 4} Z"
        fill="${primary}" stroke="${strokeInk}" stroke-width="1.5" />
      <path d="M ${cx - 21} ${g.topY - 13} Q ${cx} ${g.topY - 7} ${cx + 21} ${g.topY - 13}" fill="none" stroke="${inkOnPrimary}" stroke-opacity="0.45" stroke-width="0.9" stroke-dasharray="2.5 2.5" />
    `;
  } else if (dna.collar === 'funnel') {
    collarMarkup = `
      <path d="M ${cx - 28} ${g.topY - 2} L ${cx - 25} ${g.topY - 34} Q ${cx} ${g.topY - 28} ${cx + 25} ${g.topY - 34} L ${cx + 28} ${g.topY - 2} Q ${cx} ${g.topY + 10} ${cx - 28} ${g.topY - 2} Z"
        fill="${secondary}" stroke="${strokeInk}" stroke-width="1.5" />
      <line x1="${cx}" y1="${g.topY - 30}" x2="${cx}" y2="${g.topY + 10}" stroke="${accent}" stroke-width="2" />
    `;
  } else if (dna.collar === 'lapel') {
    collarMarkup = `
      <path d="M ${cx - 24} ${g.topY - 6} L ${cx - 46} ${g.topY + 34} L ${cx - 28} ${g.topY + 46} L ${cx - 38} ${g.topY + 62} L ${cx} ${g.topY + 96} L ${cx} ${g.topY + 18} Z"
        fill="${secondary}" fill-opacity="0.92" stroke="${strokeInk}" stroke-width="1.35" />
      <path d="M ${cx + 24} ${g.topY - 6} L ${cx + 46} ${g.topY + 34} L ${cx + 28} ${g.topY + 46} L ${cx + 38} ${g.topY + 62} L ${cx} ${g.topY + 96} L ${cx} ${g.topY + 18} Z"
        fill="${secondary}" fill-opacity="0.92" stroke="${strokeInk}" stroke-width="1.35" />
    `;
  } else if (dna.collar === 'asymmetric') {
    collarMarkup = `
      <path d="M ${cx - 26} ${g.topY - 8} L ${cx + 26} ${g.topY - 6} L ${cx + 42} ${g.topY + 36} L ${cx - 18} ${g.topY + 86} Z"
        fill="${secondary}" fill-opacity="0.9" stroke="${strokeInk}" stroke-width="1.35" />
    `;
  } else if (dna.collar === 'hooded') {
    collarMarkup = `
      <path d="M ${cx - 28} ${g.topY - 4} C ${cx - 46} ${g.topY - 42}, ${cx - 24} ${g.topY - 64}, ${cx} ${g.topY - 64} C ${cx + 24} ${g.topY - 64}, ${cx + 46} ${g.topY - 42}, ${cx + 28} ${g.topY - 4} Q ${cx} ${g.topY + 14} ${cx - 28} ${g.topY - 4} Z"
        fill="${secondary}" fill-opacity="0.84" stroke="${strokeInk}" stroke-width="1.5" />
      <path d="M ${cx - 18} ${g.topY - 8} C ${cx - 24} ${g.topY - 38}, ${cx + 24} ${g.topY - 38}, ${cx + 18} ${g.topY - 8}" fill="none" stroke="${strokeInk}" stroke-opacity="0.45" stroke-width="1.1" />
    `;
  } else if (dna.collar === 'v-neck') {
    collarMarkup = `
      <path d="M ${cx - 24} ${g.topY - 6} L ${cx} ${g.topY + 54} L ${cx + 24} ${g.topY - 6}" fill="${theme.cutoutFill}" stroke="${strokeInk}" stroke-width="1.5" />
    `;
  } else {
    collarMarkup = `
      <path d="M ${cx - 24} ${g.topY - 6} Q ${cx} ${g.topY + 16} ${cx + 24} ${g.topY - 6}" fill="none" stroke="${strokeInk}" stroke-width="1.9" />
    `;
  }

  // Details rendering
  const detailParts: string[] = [];

  if (dna.primaryTexture === 'organza' || dna.fabrics.some((f) => f.texture === 'organza')) {
    const sheerStartY = g.waistY + 28;
    detailParts.push(`
      <path d="M ${leftWaistX - 8} ${sheerStartY} L ${leftHemX - 10} ${leftHemY + 24} Q ${cx} ${leftHemY + 34} ${rightHemX + 10} ${rightHemY + 24} L ${rightWaistX + 8} ${sheerStartY} Z"
        fill="${secondary}" fill-opacity="0.32" stroke="${strokeInk}" stroke-opacity="0.4" stroke-width="1" stroke-dasharray="4 3" />
    `);
  }

  if (dna.details.includes('layered-panel')) {
    detailParts.push(`
      <path d="M ${cx + 10} ${g.topY + 26} L ${rightWaistX - 6} ${g.waistY + 18} L ${rightHemX - 12} ${rightHemY - 8} L ${cx + 6} ${g.hemY - 12} Z"
        fill="${secondary}" fill-opacity="0.28" stroke="${inkOnPrimary}" stroke-opacity="0.42" stroke-width="1" />
    `);
  }

  if (dna.details.includes('pleats')) {
    const pleatLines: string[] = [];
    const count = g.isDress ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const ratio = (i + 1) / (count + 1);
      const topX = leftWaistX + ratio * (rightWaistX - leftWaistX);
      const botX = leftHemX + ratio * (rightHemX - leftHemX);
      const botY = leftHemY + ratio * (rightHemY - leftHemY) - 4;
      pleatLines.push(
        `<line x1="${topX.toFixed(1)}" y1="${g.waistY - (g.isDress ? 52 : 6)}" x2="${botX.toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${inkOnPrimary}" stroke-opacity="0.38" stroke-width="1" />`,
      );
    }
    detailParts.push(pleatLines.join(''));
  }

  if (!isBack && dna.details.includes('zipper')) {
    const zipX = dna.collar === 'asymmetric' ? cx + 18 : cx;
    const zipStart = g.topY + 16;
    const zipEnd = Math.min(g.hemY - 14, g.waistY + 86);
    detailParts.push(`
      <line x1="${zipX}" y1="${zipStart}" x2="${zipX}" y2="${zipEnd}" stroke="${accent}" stroke-width="3.2" stroke-linecap="round" />
      <line x1="${zipX}" y1="${zipStart}" x2="${zipX}" y2="${zipEnd}" stroke="${strokeInk}" stroke-width="1" stroke-dasharray="2 3" />
      <rect x="${zipX - 4}" y="${zipStart + 18}" width="8" height="13" rx="2" fill="${accent}" stroke="${strokeInk}" stroke-width="1" />
    `);
  }

  if (!isBack && dna.details.includes('frog-buttons')) {
    const buttons = [0, 1, 2].map((idx) => {
      const y = g.topY + 42 + idx * 24;
      const x = cx + 12 + idx * 4;
      return `
        <path d="M ${x - 14} ${y} C ${x - 6} ${y - 6}, ${x + 6} ${y + 6}, ${x + 14} ${y}" fill="none" stroke="${accent}" stroke-width="2.1" stroke-linecap="round" />
        <circle cx="${x}" cy="${y}" r="3.2" fill="${accent}" stroke="${strokeInk}" stroke-width="0.9" />
      `;
    });
    detailParts.push(buttons.join(''));
  }

  if (dna.details.includes('belt')) {
    detailParts.push(`
      <rect x="${leftWaistX - 3}" y="${g.waistY - 7}" width="${(g.waistW + 3) * 2}" height="14" rx="2"
        fill="${secondary}" stroke="${strokeInk}" stroke-width="1.35" />
      ${
        !isBack
          ? `<rect x="${cx - 9}" y="${g.waistY - 9}" width="18" height="18" rx="2" fill="${accent}" stroke="${strokeInk}" stroke-width="1.2" />
             <path d="M ${cx + 6} ${g.waistY + 6} Q ${cx + 20} ${g.waistY + 54} ${cx + 12} ${Math.min(g.hemY + 14, g.waistY + 108)} L ${cx + 24} ${Math.min(g.hemY + 8, g.waistY + 102)} Q ${cx + 28} ${g.waistY + 48} ${cx + 16} ${g.waistY + 6} Z"
               fill="${secondary}" stroke="${strokeInk}" stroke-width="1.2" />`
          : `<rect x="${cx - 26}" y="${g.waistY - 9}" width="6" height="18" fill="${primary}" stroke="${strokeInk}" stroke-width="1" />
             <rect x="${cx + 20}" y="${g.waistY - 9}" width="6" height="18" fill="${primary}" stroke="${strokeInk}" stroke-width="1" />`
      }
    `);
  }

  if (!isBack && dna.details.includes('cargo-pockets')) {
    const py = g.waistY - 38;
    detailParts.push(`
      <g>
        <rect x="${leftWaistX + 10}" y="${py}" width="32" height="36" rx="2" fill="${secondary}" fill-opacity="0.72" stroke="${strokeInk}" stroke-width="1.3" />
        <path d="M ${leftWaistX + 10} ${py + 10} L ${leftWaistX + 42} ${py + 10}" stroke="${accent}" stroke-width="2" />
        <rect x="${rightWaistX - 42}" y="${py}" width="32" height="36" rx="2" fill="${secondary}" fill-opacity="0.72" stroke="${strokeInk}" stroke-width="1.3" />
        <path d="M ${rightWaistX - 42} ${py + 10} L ${rightWaistX - 10} ${py + 10}" stroke="${accent}" stroke-width="2" />
      </g>
    `);
  }

  if (dna.details.includes('cutout')) {
    detailParts.push(`
      <path d="M ${rightWaistX - 4} ${g.waistY - 12} L ${rightWaistX - 24} ${g.waistY + 4} L ${rightWaistX - 2} ${g.waistY + 18} Z"
        fill="${theme.cutoutFill}" stroke="${strokeInk}" stroke-width="1.4" />
    `);
  }

  if (dna.details.includes('embroidery')) {
    const embY = isBack ? g.topY + 84 : g.waistY + 34;
    detailParts.push(`
      <path d="M ${leftWaistX + 16} ${embY} Q ${leftWaistX + 34} ${embY - 20} ${leftWaistX + 52} ${embY + 4} T ${leftWaistX + 86} ${embY - 2}"
        fill="none" stroke="${accent}" stroke-width="1.6" stroke-dasharray="1.5 2.5" stroke-linecap="round" />
      <circle cx="${leftWaistX + 34}" cy="${embY - 10}" r="2.2" fill="${accent}" />
      <circle cx="${leftWaistX + 70}" cy="${embY}" r="2.2" fill="${accent}" />
    `);
  }

  if (dna.details.includes('raw-edge')) {
    detailParts.push(`
      <path d="M ${leftHemX + 4} ${leftHemY + 4} Q ${cx} ${Math.max(leftHemY, rightHemY) + 14} ${rightHemX - 4} ${rightHemY + 4}"
        fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="2 3" />
    `);
  }

  const centerLine = !isBack && !dna.details.includes('zipper') && !g.isDress
    ? `<line x1="${cx}" y1="${g.topY + 18}" x2="${cx}" y2="${g.hemY - 4}" stroke="${inkOnPrimary}" stroke-opacity="0.32" stroke-width="1.1" />`
    : '';

  const silkSheen =
    dna.primaryTexture === 'silk' || dna.primaryTexture === 'leather'
      ? `<path d="M ${cx - 26} ${g.topY + 24} Q ${cx - 12} ${g.waistY} ${cx - 22} ${g.hemY - 26}" fill="none" stroke="#FFFFFF" stroke-opacity="0.24" stroke-width="8" stroke-linecap="round" />`
      : '';

  const specOverlay = showSpecs
    ? `
      <g opacity="0.6" font-family="JetBrains Mono, monospace" font-size="8.5" fill="${theme.specText}">
        <line x1="${cx}" y1="22" x2="${cx}" y2="454" stroke="${theme.guideInk}" stroke-opacity="0.14" stroke-width="0.8" stroke-dasharray="4 4" />
        <line x1="${leftShoulderX}" y1="56" x2="${rightShoulderX}" y2="56" stroke="${theme.guideInk}" stroke-opacity="0.3" stroke-width="0.8" />
        <line x1="${leftShoulderX}" y1="51" x2="${leftShoulderX}" y2="61" stroke="${theme.guideInk}" stroke-opacity="0.3" stroke-width="0.8" />
        <line x1="${rightShoulderX}" y1="51" x2="${rightShoulderX}" y2="61" stroke="${theme.guideInk}" stroke-opacity="0.3" stroke-width="0.8" />
        <text x="${cx}" y="49" text-anchor="middle">${isBack ? 'BACK PATTERN' : 'FRONT PATTERN'} · ${dna.category.toUpperCase()}</text>

        <line x1="336" y1="${g.topY}" x2="336" y2="${g.hemY}" stroke="${theme.guideInk}" stroke-opacity="0.3" stroke-width="0.8" />
        <line x1="331" y1="${g.topY}" x2="341" y2="${g.topY}" stroke="${theme.guideInk}" stroke-opacity="0.3" stroke-width="0.8" />
        <line x1="331" y1="${g.hemY}" x2="341" y2="${g.hemY}" stroke="${theme.guideInk}" stroke-opacity="0.3" stroke-width="0.8" />
        <text x="344" y="${Math.round((g.topY + g.hemY) / 2)}" transform="rotate(90 344 ${Math.round((g.topY + g.hemY) / 2)})" text-anchor="middle">${dna.length.toUpperCase()}</text>

        <text x="18" y="458">${dna.primaryTexture.toUpperCase()} · ${dna.fabrics[0]?.weightGsm ?? 220}GSM</text>
        <text x="342" y="458" text-anchor="end">${dna.silhouette.toUpperCase()}</text>
      </g>
    `
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 472" width="360" height="472" fill="none">
    <defs>
      <linearGradient id="${uid}-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${primary}" stop-opacity="1" />
        <stop offset="68%" stop-color="${primary}" stop-opacity="0.93" />
        <stop offset="100%" stop-color="${secondary}" stop-opacity="0.88" />
      </linearGradient>
      <radialGradient id="${uid}-halo" cx="50%" cy="46%" r="52%">
        <stop offset="0%" stop-color="${mood === 'midnight' ? accent : secondary}" stop-opacity="${theme.haloOpacity}" />
        <stop offset="100%" stop-color="${secondary}" stop-opacity="0" />
      </radialGradient>
      <filter id="${uid}-shadow" x="-15%" y="-10%" width="130%" height="130%">
        <feDropShadow dx="0" dy="12" stdDeviation="11" flood-color="#000000" flood-opacity="${mood === 'midnight' ? '0.45' : '0.13'}" />
      </filter>
      ${texturePattern}
    </defs>

    <ellipse cx="${cx}" cy="242" rx="146" ry="178" fill="url(#${uid}-halo)" />
    ${croquisFigure}

    <g filter="url(#${uid}-shadow)">
      ${liningPeek}
      ${
        leftSleeve
          ? `<path d="${leftSleeve}" fill="url(#${uid}-grad)" stroke="${strokeInk}" stroke-width="1.5" stroke-linejoin="round" />`
          : ''
      }
      ${
        rightSleeve
          ? `<path d="${rightSleeve}" fill="url(#${uid}-grad)" stroke="${strokeInk}" stroke-width="1.5" stroke-linejoin="round" />`
          : ''
      }
      ${cuffLines}
      <path d="${bodyPath}" fill="url(#${uid}-grad)" stroke="${strokeInk}" stroke-width="1.7" stroke-linejoin="round" />
      ${
        textureFillId
          ? `<path d="${bodyPath}" fill="url(#${textureFillId})" />`
          : ''
      }
      ${drapeFolds}
      ${silkSheen}
      ${centerLine}
      ${detailParts.join('\n')}
      ${collarMarkup}
    </g>

    ${specOverlay}
  </svg>`;
}

const ANATOMY_PINS: Array<{
  zone: AnatomyZone;
  top: string;
  left: string;
  zh: string;
  en: string;
}> = [
  { zone: 'collar', top: '23%', left: '50%', zh: '领口', en: 'Collar' },
  { zone: 'sleeves', top: '36%', left: '22%', zh: '肩袖', en: 'Sleeves' },
  { zone: 'fabric', top: '40%', left: '66%', zh: '面料', en: 'Fabric' },
  { zone: 'silhouette', top: '53%', left: '34%', zh: '廓形', en: 'Fit' },
  { zone: 'details', top: '69%', left: '56%', zh: '工艺', en: 'Craft' },
];

interface GarmentIllustrationProps {
  dna: GarmentDNA;
  className?: string;
  showSpecs?: boolean;
  backdropMood?: BackdropMood;
  view?: GarmentViewSide;
  morphKey?: string | number;
  interactivePins?: boolean;
  activeZone?: AnatomyZone | null;
  locale?: Locale;
  onSelectZone?: (zone: AnatomyZone) => void;
}

export const GarmentIllustration: React.FC<GarmentIllustrationProps> = ({
  dna,
  className = '',
  showSpecs = true,
  backdropMood = 'paper',
  view = 'front',
  morphKey,
  interactivePins = false,
  activeZone = null,
  locale = 'zh',
  onSelectZone,
}) => {
  const reactId = useId().replace(/:/g, '');
  const markup = buildGarmentSvgMarkup(dna, `ft-${reactId}`, { showSpecs, backdropMood, view });

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <div
        key={`${morphKey}-${view}`}
        className="w-full h-full flex items-center justify-center animate-garment-morph"
        dangerouslySetInnerHTML={{ __html: markup }}
      />

      {/* Interactive Clickable Anatomy Pins */}
      {interactivePins && onSelectZone && (
        <div className="absolute inset-0 pointer-events-none">
          {ANATOMY_PINS.map((pin) => {
            const active = activeZone === pin.zone;
            return (
              <button
                key={pin.zone}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectZone(pin.zone);
                }}
                style={{ top: pin.top, left: pin.left }}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shadow-md border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#C83E2B] text-white border-white scale-110 z-20'
                    : 'bg-[#141413]/82 hover:bg-[#C83E2B] text-[#F6F3EC] border-[#F6F3EC]/50 backdrop-blur-xs z-10'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    active ? 'bg-white' : 'bg-[#C83E2B]'
                  }`}
                />
                <span>{locale === 'zh' ? pin.zh : pin.en}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
