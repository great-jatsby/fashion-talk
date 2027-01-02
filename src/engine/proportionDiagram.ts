/**
 * Pure Zero-Dependency Architectural Twin Silhouette & Hem-Ruler Geometry Engine (Invariant I-39)
 *
 * Shared between:
 * 1. Client interactive modals (`StoreFitVerdictModal` `/fit` & `BestieDuelModal` `/duel`)
 * 2. Cloudflare Edge OG SVG renderers (`/api/og/duel.svg` & `/api/og/fit.svg`)
 *
 * Guarantees strict anatomical coordinate monotonicity (`crownY < shoulderY < kneeY < ankleY < floorY`),
 * strict height-to-crown scaling, strict hem-drop ordering, and 100% XML/NaN-safe vector output.
 */

import type { StoreFitCategory } from './urlSpecCodecs';

export interface TwinFigureInput {
  heightCm: number;
  title: string;
  sublabel: string;
  accentHex: string;
}

export interface TwinFigureGeometry {
  centerX: number;
  heightCm: number;
  crownY: number;
  headCy: number;
  headRadius: number;
  shoulderY: number;
  waistY: number;
  hipY: number;
  kneeY: number;
  ankleY: number;
  hemY: number;
  hemRatio: number;
  floorClearanceCm: number;
  shoulderHalfW: number;
  hemHalfW: number;
  title: string;
  sublabel: string;
  accentHex: string;
}

export interface TwinProportionDiagramGeometry {
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  floorY: number;
  garmentLengthCm: number;
  category: StoreFitCategory;
  left: TwinFigureGeometry;
  right: TwinFigureGeometry;
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeHex(hex: string, fallback = '#2D5944'): string {
  return /^#[0-9A-Fa-f]{6}$/.test(hex || '') ? hex : fallback;
}

function clampFinite(val: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : fallback;
}

export function computeTwinProportionGeometry(params: {
  boxX?: number;
  boxY?: number;
  boxW?: number;
  boxH?: number;
  garmentLengthCm: number;
  category?: StoreFitCategory;
  left: TwinFigureInput;
  right: TwinFigureInput;
}): TwinProportionDiagramGeometry {
  const boxX = clampFinite(params.boxX ?? 0, -2000, 4000, 0);
  const boxY = clampFinite(params.boxY ?? 0, -2000, 4000, 0);
  const boxW = clampFinite(params.boxW ?? 520, 240, 2000, 520);
  const boxH = clampFinite(params.boxH ?? 264, 190, 1600, 264);
  const garmentLengthCm = Math.round(clampFinite(params.garmentLengthCm, 36, 155, 118));
  const category: StoreFitCategory = params.category ?? 'coat';

  const topHeaderH = 44;
  const bottomFooterH = 30;
  const floorY = Number((boxY + boxH - bottomFooterH).toFixed(2));
  const maxRefBodyPx = Math.max(110, floorY - (boxY + topHeaderH));

  const buildFigure = (input: TwinFigureInput, centerX: number): TwinFigureGeometry => {
    const h = Math.round(clampFinite(input.heightCm, 145, 205, 165));
    // Reference ceiling 210cm ensures even 205cm leaves crisp headroom below topHeaderH
    const bodyPx = (h / 210) * maxRefBodyPx;
    const crownY = Number((floorY - bodyPx).toFixed(2));
    const headRadius = Number(Math.max(6.5, bodyPx * 0.056).toFixed(2));
    const headCy = Number((crownY + headRadius).toFixed(2));
    const shoulderY = Number((crownY + bodyPx * 0.185).toFixed(2));
    const waistY = Number((crownY + bodyPx * 0.39).toFixed(2));
    const hipY = Number((crownY + bodyPx * 0.51).toFixed(2));
    const kneeY = Number((crownY + bodyPx * 0.72).toFixed(2));
    const ankleY = Number((crownY + bodyPx * 0.92).toFixed(2));

    const spanCm = h * 0.815;
    const hemRatio = Number((garmentLengthCm / spanCm).toFixed(4));
    const visualSpanPx = floorY - shoulderY;
    const visualRatio = Math.min(1.035, Math.max(0.24, hemRatio));
    const hemY = Number((shoulderY + visualSpanPx * visualRatio).toFixed(2));
    const floorClearanceCm = Math.round(spanCm - garmentLengthCm);

    const widthScale = Math.min(1.25, Math.max(0.75, boxW / 500));
    const shoulderHalfW = Number((22 * widthScale).toFixed(2));
    const flare =
      category === 'dress' || category === 'coat' || category === 'trench' ? 10 : 4;
    const hemHalfW = Number(((22 + flare) * widthScale).toFixed(2));

    return {
      centerX: Number(centerX.toFixed(2)),
      heightCm: h,
      crownY,
      headCy,
      headRadius,
      shoulderY,
      waistY,
      hipY,
      kneeY,
      ankleY,
      hemY,
      hemRatio,
      floorClearanceCm,
      shoulderHalfW,
      hemHalfW,
      title: String(input.title || `${h} cm`).slice(0, 28),
      sublabel: String(input.sublabel || '').slice(0, 32),
      accentHex: sanitizeHex(input.accentHex),
    };
  };

  const leftCenterX = boxX + boxW * 0.28;
  const rightCenterX = boxX + boxW * 0.72;

  return {
    boxX,
    boxY,
    boxW,
    boxH,
    floorY,
    garmentLengthCm,
    category,
    left: buildFigure(params.left, leftCenterX),
    right: buildFigure(params.right, rightCenterX),
  };
}

/**
 * Pure SVG `<g>` renderer used directly inside Cloudflare Edge `/api/og/duel.svg` & `/api/og/fit.svg`
 * so unfurled links and direct OG previews display an immediate visual hem-line silhouette diagram!
 */
export function buildTwinProportionSvgGroup(
  geom: TwinProportionDiagramGeometry,
  floorLabel = '0 CM FLOOR',
): string {
  const { boxX, boxY, boxW, boxH, floorY, left, right } = geom;
  const padX = Math.round(boxW * 0.07);

  const renderCol = (fig: TwinFigureGeometry): string => {
    const cx = fig.centerX;
    const sh = fig.shoulderHalfW;
    const hm = fig.hemHalfW;
    const labelY = Math.min(floorY - 7, Math.max(fig.shoulderY + 18, fig.hemY - 7));
    return [
      `<text x="${cx}" y="${boxY + 25}" text-anchor="middle" fill="#18181A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700">${escapeXml(fig.title)}</text>`,
      `<line x1="${cx - 24}" y1="${fig.crownY}" x2="${cx + 24}" y2="${fig.crownY}" stroke="#18181A" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="2 3"/>`,
      `<circle cx="${cx}" cy="${fig.headCy}" r="${fig.headRadius}" fill="none" stroke="#18181A" stroke-opacity="0.52" stroke-width="1.5"/>`,
      `<line x1="${cx}" y1="${Number((fig.headCy + fig.headRadius).toFixed(2))}" x2="${cx}" y2="${floorY}" stroke="#18181A" stroke-opacity="0.13" stroke-width="1.2"/>`,
      `<path d="M ${Number((cx - sh * 0.85).toFixed(2))} ${fig.shoulderY} L ${Number((cx + sh * 0.85).toFixed(2))} ${fig.shoulderY} L ${Number((cx + sh * 0.62).toFixed(2))} ${fig.waistY} L ${Number((cx + sh * 0.78).toFixed(2))} ${fig.hipY} L ${Number((cx + 9).toFixed(2))} ${fig.kneeY} L ${Number((cx + 7).toFixed(2))} ${floorY} M ${Number((cx - sh * 0.85).toFixed(2))} ${fig.shoulderY} L ${Number((cx - sh * 0.62).toFixed(2))} ${fig.waistY} L ${Number((cx - sh * 0.78).toFixed(2))} ${fig.hipY} L ${Number((cx - 9).toFixed(2))} ${fig.kneeY} L ${Number((cx - 7).toFixed(2))} ${floorY}" fill="none" stroke="#18181A" stroke-opacity="0.28" stroke-width="1.25"/>`,
      `<line x1="${cx - 18}" y1="${fig.kneeY}" x2="${cx + 18}" y2="${fig.kneeY}" stroke="#18181A" stroke-opacity="0.18" stroke-width="1" stroke-dasharray="2 2"/>`,
      `<path d="M ${Number((cx - sh).toFixed(2))} ${fig.shoulderY} L ${Number((cx + sh).toFixed(2))} ${fig.shoulderY} L ${Number((cx + hm).toFixed(2))} ${fig.hemY} L ${Number((cx - hm).toFixed(2))} ${fig.hemY} Z" fill="${fig.accentHex}" fill-opacity="0.2" stroke="${fig.accentHex}" stroke-width="2" stroke-linejoin="round"/>`,
      `<line x1="${Number((cx - hm - 12).toFixed(2))}" y1="${fig.hemY}" x2="${Number((cx + hm + 12).toFixed(2))}" y2="${fig.hemY}" stroke="${fig.accentHex}" stroke-width="2.4"/>`,
      fig.sublabel
        ? `<text x="${cx}" y="${labelY}" text-anchor="middle" fill="${fig.accentHex}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="700">${escapeXml(fig.sublabel)}</text>`
        : '',
    ]
      .filter(Boolean)
      .join('\n  ');
  };

  return `<g>
  <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="22" fill="#EFECE5" stroke="#18181A" stroke-opacity="0.08"/>
  <line x1="${boxX + padX}" y1="${floorY}" x2="${boxX + boxW - padX}" y2="${floorY}" stroke="#18181A" stroke-opacity="0.38" stroke-width="1.5"/>
  <text x="${boxX + padX}" y="${floorY + 18}" fill="#6E6960" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" letter-spacing="1.2">${escapeXml(floorLabel)}</text>
  <line x1="${left.centerX}" y1="${left.hemY}" x2="${right.centerX}" y2="${right.hemY}" stroke="#A64636" stroke-opacity="0.55" stroke-width="1.5" stroke-dasharray="5 4"/>
  ${renderCol(left)}
  ${renderCol(right)}
</g>`;
}
