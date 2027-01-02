import { buildGarmentSvgMarkup } from '../components/GarmentIllustration';
import { FashionDesign, HemBlockCode } from '../types/fashion';
import { buildProductionCutSheet, GradedSize } from './cutSheetEngine';

export interface DxfExportOptions {
  size: GradedSize;
  hemBlock?: HemBlockCode;
  seamAllowanceCm?: number;
}

export interface DxfPatternSummary {
  dxfContent: string;
  fileName: string;
  unit: 'cm';
  size: GradedSize;
  hemBlock: HemBlockCode;
  pieceNames: string[];
  boundingWidthCm: number;
  boundingHeightCm: number;
}

function asciiClean(input: string): string {
  return (input || '').replace(/[^\x20-\x7E]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeXmlText(input: string): string {
  return asciiClean(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmt(n: number): string {
  return Number.isFinite(n) ? Number(n.toFixed(2)).toString() : '0';
}

function dxfClosedPolyline(
  layer: string,
  pts: Array<[number, number]>,
): string {
  const lines: string[] = [
    '0',
    'POLYLINE',
    '8',
    layer,
    '66',
    '1',
    '70',
    '1',
  ];
  for (const [x, y] of pts) {
    lines.push('0', 'VERTEX', '8', layer, '10', fmt(x), '20', fmt(y), '30', '0.0');
  }
  lines.push('0', 'SEQEND');
  return lines.join('\n');
}

function dxfLine(
  layer: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  return [
    '0',
    'LINE',
    '8',
    layer,
    '10',
    fmt(x1),
    '20',
    fmt(y1),
    '30',
    '0.0',
    '11',
    fmt(x2),
    '21',
    fmt(y2),
    '31',
    '0.0',
  ].join('\n');
}

function dxfText(
  layer: string,
  x: number,
  y: number,
  heightCm: number,
  text: string,
): string {
  return [
    '0',
    'TEXT',
    '8',
    layer,
    '10',
    fmt(x),
    '20',
    fmt(y),
    '30',
    '0.0',
    '40',
    fmt(heightCm),
    '1',
    asciiClean(text) || 'PATTERN_PIECE',
  ].join('\n');
}

function expandPolygonBox(
  pts: Array<[number, number]>,
  sa: number,
): Array<[number, number]> {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dx / len) * sa * 1.15, y + (dy / len) * sa * 1.15];
  });
}

/**
 * V3.5 Open Couture 1:1 Scale (Centimeter) AutoCAD R12 (.DXF) Starter Pattern Block Exporter:
 * - Zero cloud storage, zero AI token cost — generates valid AC1009 ASCII DXF directly in browser
 * - Imports into CLO3D, Gerber Accumark, Lectra Modaris, Browzwear, QCAD, and Adobe Illustrator
 * - Includes 4 graded pieces (FRONT_BODICE, BACK_BODICE, SLEEVE_BLOCK, COLLAR_BAND) across 4 CAD layers
 *   (`SEW_LINE`, `CUT_LINE`, `GRAINLINE`, `ANNOTATION`) with Petite (-6cm) / Tall (+6cm) pre-cut calibration!
 */
export function buildGarmentPatternDxf(
  design: FashionDesign,
  options: DxfExportOptions = { size: 'M' },
): DxfPatternSummary {
  const size = options.size;
  const hemBlock: HemBlockCode = options.hemBlock ?? 'standard_0cm';
  const rawSa = Number(options.seamAllowanceCm);
  const sa = Number.isFinite(rawSa)
    ? Math.min(6, Math.max(0, Number(rawSa.toFixed(2))))
    : 1.5;
  const sheet = buildProductionCutSheet(design, 'en');

  const getMeas = (code: string, fallback: number): number => {
    const row = sheet.measurements.find((m) => m.code === code);
    return row?.valuesCm[size] ?? fallback;
  };

  const halfChest = getMeas('A', 56);
  const shoulderAcross = getMeas('B', 46);
  const rawBackLength = getMeas('C', 98);
  const rawSleeveLength = getMeas('D', 61);
  const hemSweepHalf = getMeas('E', halfChest + 6);

  const hemDeltaCm = hemBlock === 'petite_-6cm' ? -6 : hemBlock === 'tall_+6cm' ? 6 : 0;
  const sleeveDeltaCm = hemBlock === 'tall_+6cm' ? 2 : hemBlock === 'petite_-6cm' ? -1.5 : 0;

  const bodyLen = Math.max(40, rawBackLength + hemDeltaCm);
  const sleeveLen = Math.max(22, rawSleeveLength + sleeveDeltaCm);
  const quarterChest = Number((halfChest / 2).toFixed(2));
  const halfShoulder = Number((shoulderAcross / 2).toFixed(2));
  const quarterHem = Number((hemSweepHalf / 2).toFixed(2));
  const armholeDepth = Number(Math.min(28, Math.max(20, quarterChest * 0.82)).toFixed(2));
  const waistIndent =
    design.dna.silhouette === 'tailored' || design.dna.silhouette === 'architectural' ? 2.4 : 0.6;

  const entities: string[] = [];
  const pieceNames: string[] = [];

  // Piece 1: FRONT_BODICE (x offset = 0)
  const fx = 0;
  const frontOverlap = design.dna.category === 'trench' || design.dna.category === 'coat' ? 4.5 : 2.0;
  const frontPts: Array<[number, number]> = [
    [fx, 0], // Hem center-front + overlap
    [fx + quarterHem + frontOverlap, 0], // Hem side seam
    [fx + quarterChest + frontOverlap - waistIndent, bodyLen * 0.56], // Waist side shaping
    [fx + quarterChest + frontOverlap, bodyLen - armholeDepth], // Underarm pitch
    [fx + halfShoulder + frontOverlap, bodyLen - 3.2], // Shoulder tip
    [fx + 8.5 + frontOverlap, bodyLen], // High point shoulder (HPS)
    [fx, bodyLen - 7.5], // Center-front neck drop
  ];
  entities.push(dxfClosedPolyline('SEW_LINE', frontPts));
  entities.push(dxfClosedPolyline('CUT_LINE', expandPolygonBox(frontPts, sa)));
  entities.push(dxfLine('GRAINLINE', fx + 10, 12, fx + 10, bodyLen - 16));
  entities.push(
    dxfText(
      'ANNOTATION',
      fx + 4,
      bodyLen * 0.46,
      1.7,
      `01 FRONT_BODICE (CUT 2) | SIZE ${size} | ${hemBlock.toUpperCase()}`,
    ),
  );
  entities.push(
    dxfText(
      'ANNOTATION',
      fx + 4,
      bodyLen * 0.46 - 3.2,
      1.3,
      `${asciiClean(design.titleEn || design.issueCode)} | ${design.dna.fabrics[0]?.weightGsm ?? 220}GSM | SA ${sa}CM`,
    ),
  );
  pieceNames.push('FRONT_BODICE');

  // Piece 2: BACK_BODICE (x offset = quarterHem + frontOverlap + 18)
  const bx = quarterHem + frontOverlap + 18;
  const backPts: Array<[number, number]> = [
    [bx, 0], // Center-back fold hem
    [bx + quarterHem, 0], // Back side hem
    [bx + quarterChest - waistIndent * 0.7, bodyLen * 0.56], // Back waist
    [bx + quarterChest, bodyLen - armholeDepth], // Back underarm
    [bx + halfShoulder, bodyLen - 2.6], // Back shoulder tip
    [bx + 8.2, bodyLen], // Back HPS
    [bx, bodyLen - 2.2], // Center-back neck
  ];
  entities.push(dxfClosedPolyline('SEW_LINE', backPts));
  entities.push(dxfClosedPolyline('CUT_LINE', expandPolygonBox(backPts, sa)));
  entities.push(dxfLine('GRAINLINE', bx + 8, 12, bx + 8, bodyLen - 14));
  entities.push(
    dxfText('ANNOTATION', bx + 3, bodyLen * 0.46, 1.7, `02 BACK_BODICE (CUT 1 ON FOLD) | SIZE ${size}`),
  );
  pieceNames.push('BACK_BODICE');

  // Piece 3: SLEEVE_BLOCK (if not sleeveless)
  let nextX = bx + quarterHem + 18;
  if (design.dna.sleeves !== 'sleeveless') {
    const bicepW = Number(Math.max(32, armholeDepth * 1.58).toFixed(2));
    const cuffW =
      design.dna.sleeves === 'bell' || design.dna.sleeves === 'wide'
        ? Number((bicepW * 1.08).toFixed(2))
        : Number((bicepW * 0.68).toFixed(2));
    const capH = 14.5;
    const sx = nextX;
    const diffSide = (bicepW - cuffW) / 2;
    const sleevePts: Array<[number, number]> = [
      [sx + diffSide, 0],
      [sx + diffSide + cuffW, 0],
      [sx + bicepW, sleeveLen - capH],
      [sx + bicepW * 0.5, sleeveLen], // Sleeve crown apex
      [sx, sleeveLen - capH],
    ];
    entities.push(dxfClosedPolyline('SEW_LINE', sleevePts));
    entities.push(dxfClosedPolyline('CUT_LINE', expandPolygonBox(sleevePts, sa)));
    entities.push(dxfLine('GRAINLINE', sx + bicepW * 0.5, 8, sx + bicepW * 0.5, sleeveLen - 8));
    entities.push(
      dxfText('ANNOTATION', sx + 4, sleeveLen * 0.45, 1.6, `03 SLEEVE_BLOCK (CUT 2) | LEN ${fmt(sleeveLen)}CM`),
    );
    pieceNames.push('SLEEVE_BLOCK');
    nextX = sx + bicepW + 16;
  }

  // Piece 4: COLLAR_BAND
  const neckHalf = 21.5;
  const collarH =
    design.dna.collar === 'funnel' ? 9.5 : design.dna.collar === 'mandarin' ? 4.8 : 7.2;
  const cx = nextX;
  const collarPts: Array<[number, number]> = [
    [cx, 0],
    [cx + neckHalf * 2, 0],
    [cx + neckHalf * 2, collarH],
    [cx, collarH],
  ];
  entities.push(dxfClosedPolyline('SEW_LINE', collarPts));
  entities.push(dxfClosedPolyline('CUT_LINE', expandPolygonBox(collarPts, sa)));
  entities.push(
    dxfText('ANNOTATION', cx + 2, collarH * 0.35, 1.4, `04 COLLAR_${design.dna.collar.toUpperCase()} (CUT 2)`),
  );
  pieceNames.push('COLLAR_BAND');

  const hasSleevePiece = design.dna.sleeves !== 'sleeveless';
  const maxPieceHeight = hasSleevePiece ? Math.max(bodyLen, sleeveLen) : bodyLen;
  const boundingWidthCm = Number((cx + neckHalf * 2 + sa * 2).toFixed(1));
  const boundingHeightCm = Number((maxPieceHeight + sa * 2).toFixed(1));

  const dxfHeader = [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '9',
    '$INSUNITS',
    '70',
    '5',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    '4',
    '0',
    'LAYER',
    '2',
    'CUT_LINE',
    '70',
    '0',
    '62',
    '7',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'SEW_LINE',
    '70',
    '0',
    '62',
    '1',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'GRAINLINE',
    '70',
    '0',
    '62',
    '3',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'ANNOTATION',
    '70',
    '0',
    '62',
    '5',
    '6',
    'CONTINUOUS',
    '0',
    'ENDTAB',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
    ...entities,
    '0',
    'ENDSEC',
    '0',
    'EOF',
    '',
  ].join('\n');

  const slugBase =
    (design.slug || design.issueCode || '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pattern-block';
  const fileName = `${slugBase}-${size.toLowerCase()}-${hemBlock.replace(/[^a-z0-9]+/g, '')}.dxf`;

  return {
    dxfContent: dxfHeader,
    fileName,
    unit: 'cm',
    size,
    hemBlock,
    pieceNames,
    boundingWidthCm,
    boundingHeightCm,
  };
}

/**
 * Exports a clean side-by-side Front + Back Technical Vector Flat `.SVG` sheet ($0 storage cost)
 * ready for Adobe Illustrator, Clo3D reference boards, or factory tech packs.
 */
export function buildCombinedTechFlatSvg(design: FashionDesign): string {
  const frontSvg = buildGarmentSvgMarkup(design.dna, 'vec-front', {
    view: 'front',
    showSpecs: true,
    backdropMood: 'paper',
  });
  const backSvg = buildGarmentSvgMarkup(design.dna, 'vec-back', {
    view: 'back',
    showSpecs: false,
    backdropMood: 'paper',
  });

  // Strip outer <svg ...> wrapper to nest cleanly inside a 1080x720 dual-artboard vector sheet
  const unwrap = (raw: string) =>
    raw
      .replace(/^[\s\S]*?<svg[^>]*>/i, '')
      .replace(/<\/svg>\s*$/i, '');

  const title = escapeXmlText(design.titleEn || design.title || design.issueCode || 'GARMENT');
  const safeCode = escapeXmlText(design.issueCode || 'FT');
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 720" width="1040" height="720">`,
    `  <rect width="1040" height="720" fill="#FAF9F6"/>`,
    `  <text x="44" y="42" font-family="sans-serif" font-size="16" font-weight="700" fill="#141416">FASHION TALK VECTOR TECH FLATS · ${title} (${safeCode})</text>`,
    `  <g transform="translate(30, 62) scale(0.92)">${unwrap(frontSvg)}</g>`,
    `  <g transform="translate(530, 62) scale(0.92)">${unwrap(backSvg)}</g>`,
    `</svg>`,
  ].join('\n');
}
