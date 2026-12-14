import { CREATOR_CONFIG } from '../config/creator';
import {
  BackdropMood,
  CallingCardTheme,
  DesignerProfile,
  FashionDesign,
  Locale,
  PosterFormat,
  PosterTheme,
} from '../types/fashion';
import { buildGarmentSvgMarkup } from '../components/GarmentIllustration';
import { computeGarmentDiff } from './aiPacketParser';
import { CALLING_CARD_THEMES, extractStudioSignaturePalette } from './callingCardKit';
import { cmToFeetInches, evaluateGarmentFit } from './fitPhysics';
import { resolveArtDirectionVisual } from './visualDirector';

export interface PosterOptions {
  format: PosterFormat;
  theme: PosterTheme;
  designerHandle: string;
  issueStamp: string;
  showWatermark: boolean;
  locale: Locale;
}

const DIMENSIONS: Record<PosterFormat, { width: number; height: number }> = {
  'xhs-3x4': { width: 1080, height: 1440 },
  'story-9x16': { width: 1080, height: 1920 },
  'cover-16x9': { width: 1600, height: 900 },
};

const THEME_TOKENS: Record<
  PosterTheme,
  {
    bg: string;
    grid: string;
    frame: string;
    artBg: string;
    artBorder: string;
    ink: string;
    muted: string;
    rule: string;
    svgBackdrop: BackdropMood;
  }
> = {
  'vogue-ivory': {
    bg: '#F6F3EC',
    grid: 'rgba(20, 20, 19, 0.04)',
    frame: '#141413',
    artBg: '#EFEAE0',
    artBorder: '#D5CEC0',
    ink: '#141413',
    muted: '#5C5952',
    rule: '#DED8CC',
    svgBackdrop: 'paper',
  },
  'dazed-noir': {
    bg: '#121211',
    grid: 'rgba(246, 243, 236, 0.045)',
    frame: '#EAE4D7',
    artBg: '#1B1A18',
    artBorder: '#35332E',
    ink: '#F6F3EC',
    muted: '#A9A396',
    rule: '#2F2E2A',
    svgBackdrop: 'midnight',
  },
  'atelier-archive': {
    bg: '#ECE5D6',
    grid: 'rgba(20, 20, 19, 0.065)',
    frame: '#262420',
    artBg: '#E4DCCB',
    artBorder: '#C7BDA9',
    ink: '#1B1A18',
    muted: '#565148',
    rule: '#C9BFA9',
    svgBackdrop: 'concrete',
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

const NO_LINE_START_PUNCT = new Set(['，', '。', '、', '！', '？', '；', '：', '”', '’', '）', '】', ',', '.', '!', '?', ';', ':']);

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      // Kinsoku: never start next line with closing/pause punctuation
      if (NO_LINE_START_PUNCT.has(ch)) {
        lines.push(next);
        current = '';
      } else {
        lines.push(current);
        current = ch;
      }
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain',
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let dx = x;
  let dy = y;

  if (fit === 'cover') {
    if (imgRatio > boxRatio) {
      drawH = h;
      drawW = h * imgRatio;
      dx = x - (drawW - w) / 2;
    } else {
      drawW = w;
      drawH = w / imgRatio;
      dy = y - (drawH - h) / 2;
    }
  } else {
    if (imgRatio > boxRatio) {
      drawW = w;
      drawH = w / imgRatio;
      dy = y + (h - drawH) / 2;
    } else {
      drawH = h;
      drawW = h * imgRatio;
      dx = x + (w - drawW) / 2;
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

export async function renderEditorialPoster(
  design: FashionDesign,
  options: PosterOptions,
): Promise<string> {
  const { width, height } = DIMENSIONS[options.format];
  const theme = THEME_TOKENS[options.theme || 'vogue-ivory'];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // 1. Paper / Noir backdrop
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Drafting grid
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  const step = options.theme === 'atelier-archive' ? 32 : 44;
  for (let gx = step; gx < width; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = step; gy < height; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Outer hairline editorial frame
  const pad = options.format === 'cover-16x9' ? 48 : 56;
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Load garment visual via resolveArtDirectionVisual (custom photo or art-directed studio shoot)
  const artDir = resolveArtDirectionVisual(design);
  let artImage: HTMLImageElement;
  let fitMode: 'cover' | 'contain' = 'cover';
  try {
    artImage = await loadImage(artDir.imageUrl);
    fitMode = 'cover';
  } catch {
    const svg = buildGarmentSvgMarkup(design.dna, 'poster', {
      showSpecs: true,
      backdropMood: theme.svgBackdrop,
    });
    artImage = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    fitMode = 'contain';
  }

  const primaryHex = design.dna.palette[0]?.hex || '#1E3A3A';
  const accentHex = options.theme === 'dazed-noir' ? '#D6452E' : design.dna.palette[2]?.hex || '#C83E2B';

  if (options.format === 'cover-16x9') {
    const innerX = pad + 44;
    const innerY = pad + 44;
    const artW = 540;
    const artH = height - pad * 2 - 88;

    ctx.fillStyle = theme.artBg;
    ctx.fillRect(innerX, innerY, artW, artH);
    ctx.strokeStyle = theme.artBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(innerX, innerY, artW, artH);
    drawCoverImage(ctx, artImage, innerX + 16, innerY + 16, artW - 32, artH - 32, fitMode);

    const colX = innerX + artW + 58;
    const colW = width - pad - 44 - colX;

    ctx.fillStyle = accentHex;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`FASHION TALK · ${options.issueStamp.toUpperCase()}`, colX, innerY + 26);

    ctx.fillStyle = theme.ink;
    ctx.font = '700 62px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
    const titleLines = wrapText(ctx, options.locale === 'zh' ? design.title : design.titleEn, colW, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, colX, innerY + 110 + idx * 74);
    });

    ctx.fillStyle = theme.muted;
    ctx.font = '500 21px "Inter", sans-serif';
    ctx.fillText(options.locale === 'zh' ? design.titleEn : design.title, colX, innerY + 226);

    ctx.fillStyle = theme.frame;
    ctx.fillRect(colX, innerY + 252, colW, 2);

    ctx.fillStyle = theme.ink;
    ctx.font = 'italic 30px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
    const quoteLines = wrapText(ctx, `“${design.voiceQuote}”`, colW, 4);
    quoteLines.forEach((line, idx) => {
      ctx.fillText(line, colX, innerY + 314 + idx * 44);
    });

    const swatchY = height - pad - 190;
    design.dna.palette.forEach((sw, idx) => {
      const sx = colX + idx * 240;
      ctx.fillStyle = sw.hex;
      ctx.fillRect(sx, swatchY, 44, 44);
      ctx.strokeStyle = theme.frame;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, swatchY, 44, 44);
      ctx.fillStyle = theme.ink;
      ctx.font = '600 18px "Inter", sans-serif';
      ctx.fillText(options.locale === 'zh' ? sw.name : sw.nameEn, sx + 56, swatchY + 19);
      ctx.fillStyle = theme.muted;
      ctx.font = '400 15px "JetBrains Mono", monospace';
      ctx.fillText(sw.hex.toUpperCase(), sx + 56, swatchY + 41);
    });

    const footY = height - pad - 58;
    ctx.fillStyle = theme.ink;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`DESIGNED BY ${options.designerHandle}`, colX, footY);

    if (options.showWatermark) {
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'right';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText(`SPOKEN AT ${CREATOR_CONFIG.siteUrl.toUpperCase()}`, width - pad - 44, footY);
      ctx.textAlign = 'left';
    }
  } else {
    const isStory = options.format === 'story-9x16';
    const innerX = pad + 42;
    const innerW = width - innerX * 2;
    let cursorY = pad + 62;

    // Top Masthead Bar
    ctx.fillStyle = theme.ink;
    ctx.font = '700 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('FASHION TALK', innerX, cursorY);

    ctx.fillStyle = accentHex;
    ctx.textAlign = 'right';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(options.issueStamp.toUpperCase(), width - innerX, cursorY - 8);
    ctx.textAlign = 'left';

    cursorY += 22;
    ctx.fillStyle = theme.frame;
    ctx.fillRect(innerX, cursorY, innerW, 2);

    // Artwork Stage
    cursorY += 28;
    const artH = isStory ? 960 : 690;
    ctx.fillStyle = theme.artBg;
    ctx.fillRect(innerX, cursorY, innerW, artH);
    ctx.strokeStyle = theme.artBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(innerX, cursorY, innerW, artH);

    drawCoverImage(ctx, artImage, innerX + 20, cursorY + 20, innerW - 40, artH - 40, fitMode);

    ctx.fillStyle = options.theme === 'dazed-noir' ? '#C83E2B' : primaryHex;
    ctx.fillRect(innerX + 24, cursorY + 24, 144, 38);
    ctx.fillStyle = '#F6F3EC';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(design.issueCode, innerX + 42, cursorY + 49);

    if (options.theme === 'atelier-archive') {
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'right';
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText(
        `${design.dna.fabrics[0]?.percentage ?? 70}% ${design.dna.fabrics[0]?.texture.toUpperCase() ?? 'SILK'} · ${design.dna.fabrics[0]?.weightGsm ?? 220}GSM`,
        innerX + innerW - 24,
        cursorY + 48,
      );
      ctx.textAlign = 'left';
    }

    cursorY += artH + 54;

    // Garment Title
    ctx.fillStyle = theme.ink;
    ctx.font = '700 50px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
    const titleText = options.locale === 'zh' ? design.title : design.titleEn;
    const titleLines = wrapText(ctx, titleText, innerW, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, innerX, cursorY + i * 58);
    });
    cursorY += titleLines.length * 56 + 10;

    // Subtitle
    ctx.fillStyle = theme.muted;
    ctx.font = '500 20px "JetBrains Mono", monospace';
    const subText =
      options.locale === 'zh'
        ? `${design.titleEn} · ${design.dna.fabrics[0]?.name ?? ''}`
        : `${design.dna.silhouette.toUpperCase()} · ${design.dna.fabrics[0]?.nameEn ?? ''}`;
    ctx.fillText(subText.slice(0, 62), innerX, cursorY);

    cursorY += 46;

    // Spoken Quote Box
    ctx.fillStyle = accentHex;
    ctx.fillRect(innerX, cursorY - 26, 4, isStory ? 170 : 124);

    ctx.fillStyle = theme.ink;
    ctx.font = 'italic 27px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
    const qLines = wrapText(ctx, `“${design.voiceQuote}”`, innerW - 30, isStory ? 4 : 3);
    qLines.forEach((line, i) => {
      ctx.fillText(line, innerX + 24, cursorY + 4 + i * 40);
    });

    // Bottom Color Palette & Attribution
    const swatchY = height - pad - (isStory ? 230 : 178);
    design.dna.palette.forEach((sw, idx) => {
      const sx = innerX + idx * 290;
      ctx.fillStyle = sw.hex;
      ctx.fillRect(sx, swatchY, 44, 44);
      ctx.strokeStyle = theme.frame;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, swatchY, 44, 44);
      ctx.fillStyle = theme.ink;
      ctx.font = '600 18px "Inter", sans-serif';
      ctx.fillText(options.locale === 'zh' ? sw.name : sw.nameEn, sx + 56, swatchY + 19);
      ctx.fillStyle = theme.muted;
      ctx.font = '400 15px "JetBrains Mono", monospace';
      ctx.fillText(sw.hex.toUpperCase(), sx + 56, swatchY + 40);
    });

    const footerLineY = height - pad - 92;
    ctx.fillStyle = theme.rule;
    ctx.fillRect(innerX, footerLineY, innerW, 1.5);

    const footerTextY = height - pad - 44;
    ctx.fillStyle = theme.ink;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`DESIGNED BY ${options.designerHandle}`, innerX, footerTextY);

    if (options.showWatermark) {
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'right';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText(`SPEAK YOURS · ${CREATOR_CONFIG.siteUrl.toUpperCase()}`, width - innerX, footerTextY);
      ctx.textAlign = 'left';
    }
  }

  return canvas.toDataURL('image/png');
}

export async function renderCapsulePoster(
  title: string,
  looks: FashionDesign[],
  designerHandle: string,
  locale: Locale,
): Promise<string> {
  const width = 1440;
  const height = 1800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // Deep obsidian runway lookbook sheet
  ctx.fillStyle = '#111110';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(246, 243, 236, 0.04)';
  ctx.lineWidth = 1;
  for (let gx = 48; gx < width; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 48; gy < height; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  const pad = 64;
  ctx.strokeStyle = '#EAE4D7';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Header
  ctx.fillStyle = '#C83E2B';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(`FASHION TALK · CAPSULE COLLECTION (${looks.slice(0, 4).length} LOOKS)`, pad + 44, pad + 64);

  ctx.fillStyle = '#F6F3EC';
  ctx.font = '700 58px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
  ctx.fillText(title.slice(0, 26), pad + 44, pad + 138);

  ctx.fillStyle = '#33312D';
  ctx.fillRect(pad + 44, pad + 168, width - (pad + 44) * 2, 2);

  // 2x2 Editorial Grid
  const selected = looks.slice(0, 4);
  const gridTop = pad + 206;
  const gap = 36;
  const cellW = Math.floor((width - (pad + 44) * 2 - gap) / 2);
  const cellH = 610;

  for (let i = 0; i < selected.length; i++) {
    const look = selected[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = pad + 44 + col * (cellW + gap);
    const y = gridTop + row * (cellH + gap);

    ctx.fillStyle = '#1B1A18';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.strokeStyle = '#383631';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, cellW, cellH);

    let img: HTMLImageElement;
    let fit: 'cover' | 'contain' = 'contain';
    if (look.customImageUrl) {
      try {
        img = await loadImage(look.customImageUrl);
        fit = 'cover';
      } catch {
        const svg = buildGarmentSvgMarkup(look.dna, `cap-${i}`, {
          showSpecs: false,
          backdropMood: 'midnight',
        });
        img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      }
    } else {
      const svg = buildGarmentSvgMarkup(look.dna, `cap-${i}`, {
        showSpecs: false,
        backdropMood: 'midnight',
      });
      img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    }

    drawCoverImage(ctx, img, x, y, cellW, cellH - 96, fit);

    // Look number badge
    ctx.fillStyle = 'rgba(17,17,16,0.82)';
    ctx.fillRect(x + 18, y + 18, 108, 34);
    ctx.fillStyle = '#F6F3EC';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(`LOOK 0${i + 1}`, x + 32, y + 40);

    // Caption bar
    ctx.fillStyle = '#141413';
    ctx.fillRect(x, y + cellH - 96, cellW, 96);
    ctx.fillStyle = '#F6F3EC';
    ctx.font = '700 26px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
    ctx.fillText((locale === 'zh' ? look.title : look.titleEn).slice(0, 22), x + 22, y + cellH - 52);

    ctx.fillStyle = '#A9A396';
    ctx.font = '400 16px "JetBrains Mono", monospace';
    const fabLabel = look.dna.fabrics[0]
      ? `${look.dna.fabrics[0].percentage}% ${locale === 'zh' ? look.dna.fabrics[0].name : look.dna.fabrics[0].nameEn}`
      : look.issueCode;
    ctx.fillText(`${look.issueCode} · ${fabLabel}`.slice(0, 34), x + 22, y + cellH - 22);
  }

  // Synthesized Palette Harmony Bar at Footer
  const footBarY = height - pad - 146;
  const barW = width - (pad + 44) * 2;
  const swatchColors = selected.flatMap((l) => l.dna.palette.slice(0, 2).map((p) => p.hex));
  if (swatchColors.length > 0) {
    const swW = barW / swatchColors.length;
    swatchColors.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.fillRect(pad + 44 + idx * swW, footBarY, swW + 1, 22);
    });
  }

  // Credits
  const footY = height - pad - 54;
  ctx.fillStyle = '#F6F3EC';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`CURATED & SPOKEN BY ${designerHandle}`, pad + 44, footY);

  ctx.fillStyle = '#A9A396';
  ctx.textAlign = 'right';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(`FASHION TALK · ${CREATOR_CONFIG.siteUrl.toUpperCase()}`, width - pad - 44, footY);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export type CallingCardFormat = 'portrait' | 'business';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * V1.1 Luxury Designer Calling Card PNG Renderer:
 * - Modern Plus Jakarta Sans + Noto Sans SC luxury fashion aesthetic (zero newspaper serif / dev jargon)
 * - Supports 3 curated finishes (Gallery Ivory / Editorial Noir / Warm Linen)
 * - Supports 2 formats: Portrait 4:5 (1080x1350 for IG/TikTok/X) & Horizontal Business Card (1440x840)
 * - Renders studio portrait avatar, 5-swatch signature color DNA ribbon, lookbook triptych, and live link
 */
export async function renderDesignerCallingCard(
  profile: DesignerProfile,
  looks: FashionDesign[],
  locale: Locale,
  options?: {
    format?: CallingCardFormat;
    theme?: CallingCardTheme;
  },
): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const format: CallingCardFormat = options?.format ?? 'portrait';
  const themeId: CallingCardTheme = options?.theme ?? profile.cardTheme ?? 'ivory';
  const theme = CALLING_CARD_THEMES[themeId];
  const swatches = extractStudioSignaturePalette(profile, looks);
  const bioStr =
    locale === 'es' && profile.bioEs
      ? profile.bioEs
      : locale === 'zh' && profile.bioZh
        ? profile.bioZh
        : profile.bio;

  const portraitSrc =
    profile.avatarImageUrl ||
    (looks[0] ? resolveArtDirectionVisual(looks[0]).imageUrl : undefined);
  let portraitImg: HTMLImageElement | null = null;
  if (portraitSrc) {
    try {
      portraitImg = await loadImage(portraitSrc);
    } catch {
      portraitImg = null;
    }
  }

  const sans = '"Plus Jakarta Sans", "Noto Sans SC", -apple-system, sans-serif';

  if (format === 'business') {
    const width = 1440;
    const height = 840;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // Outer ambient frame
    ctx.fillStyle = themeId === 'noir' ? '#0C0C0B' : '#EFECE5';
    ctx.fillRect(0, 0, width, height);

    const pad = 42;
    const cardW = width - pad * 2;
    const cardH = height - pad * 2;
    drawRoundedRectPath(ctx, pad, pad, cardW, cardH, 34);
    ctx.fillStyle = theme.bg;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left 3:4 Portrait column
    const photoX = pad + 44;
    const photoY = pad + 44;
    const photoW = 420;
    const photoH = cardH - 88;
    ctx.save();
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 22);
    ctx.clip();
    if (portraitImg) {
      drawCoverImage(ctx, portraitImg, photoX, photoY, photoW, photoH, 'cover');
    } else {
      ctx.fillStyle = profile.avatarHex || '#1F3A3D';
      ctx.fillRect(photoX, photoY, photoW, photoH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 96px ${sans}`;
      ctx.textAlign = 'center';
      ctx.fillText(profile.displayName.slice(0, 1).toUpperCase(), photoX + photoW / 2, photoY + photoH / 2 + 34);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    // Right typography column
    const colX = photoX + photoW + 64;
    const colW = width - pad - 56 - colX;
    let y = pad + 88;

    ctx.fillStyle = theme.muted;
    ctx.font = `600 17px ${sans}`;
    ctx.fillText('FASHION TALK  ·  STUDIO CALLING CARD', colX, y);

    if (profile.availableForWork) {
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.accent;
      ctx.font = `600 16px ${sans}`;
      ctx.fillText(
        locale === 'zh' ? '● 开放定制与合作' : locale === 'es' ? '● ENCARGOS ABIERTOS' : '● OPEN FOR COMMISSIONS',
        width - pad - 56,
        y,
      );
      ctx.textAlign = 'left';
    }

    y += 86;
    ctx.fillStyle = theme.ink;
    ctx.font = `700 62px ${sans}`;
    const nameLines = wrapText(ctx, profile.displayName, colW, 2);
    nameLines.forEach((line, idx) => {
      ctx.fillText(line, colX, y + idx * 72);
    });
    y += nameLines.length * 72 + 6;

    ctx.fillStyle = theme.accent;
    ctx.font = `600 24px ${sans}`;
    ctx.fillText(`fashiontalk.app/@${profile.handle}`, colX, y);

    y += 40;
    ctx.fillStyle = theme.muted;
    ctx.font = `500 21px ${sans}`;
    ctx.fillText(`${profile.location}  ·  ${profile.specialty}`, colX, y);

    y += 56;
    ctx.fillStyle = theme.ink;
    ctx.globalAlpha = 0.85;
    ctx.font = `400 24px ${sans}`;
    const bioLines = wrapText(ctx, bioStr, colW, 3);
    bioLines.forEach((line, idx) => {
      ctx.fillText(line, colX, y + idx * 38);
    });
    ctx.globalAlpha = 1;

    // Signature Color DNA Ribbon
    const swatchY = height - pad - 178;
    ctx.fillStyle = theme.muted;
    ctx.font = `600 14px ${sans}`;
    ctx.fillText(
      locale === 'zh' ? '工作室标志色卡' : locale === 'es' ? 'PALETA FIRMA' : 'SIGNATURE PALETTE',
      colX,
      swatchY - 16,
    );
    swatches.slice(0, 5).forEach((sw, idx) => {
      const sx = colX + idx * 62;
      ctx.beginPath();
      ctx.arc(sx + 18, swatchY + 18, 18, 0, Math.PI * 2);
      ctx.fillStyle = sw.hex;
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Bottom Divider + Handle & Stats
    const footLineY = height - pad - 102;
    ctx.fillStyle = theme.border;
    ctx.fillRect(colX, footLineY, colW, 1.5);

    const footY = height - pad - 54;
    ctx.fillStyle = theme.ink;
    ctx.font = `600 22px ${sans}`;
    ctx.fillText(`@${profile.handle}`, colX, footY);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.muted;
    ctx.font = `500 18px ${sans}`;
    ctx.fillText(`${profile.handle}.fashiontalk.app`, width - pad - 56, footY);
    ctx.textAlign = 'left';

    return canvas.toDataURL('image/png');
  }

  // PORTRAIT 4:5 EDITION (1080 x 1350)
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.fillStyle = themeId === 'noir' ? '#0C0C0B' : '#EFECE5';
  ctx.fillRect(0, 0, width, height);

  const pad = 44;
  drawRoundedRectPath(ctx, pad, pad, width - pad * 2, height - pad * 2, 34);
  ctx.fillStyle = theme.bg;
  ctx.fill();
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerX = pad + 56;
  const innerW = width - (pad + 56) * 2;
  let y = pad + 78;

  ctx.fillStyle = theme.muted;
  ctx.font = `600 17px ${sans}`;
  ctx.fillText('FASHION TALK  ·  STUDIO CALLING CARD', innerX, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accent;
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(
    profile.availableForWork
      ? locale === 'zh'
        ? '● 开放定制与合作'
        : locale === 'es'
          ? '● DISPONIBLE'
          : '● OPEN FOR COMMISSIONS'
      : 'INDEPENDENT STUDIO',
    width - innerX,
    y,
  );
  ctx.textAlign = 'left';

  y += 28;
  ctx.fillStyle = theme.border;
  ctx.fillRect(innerX, y, innerW, 1.5);

  // Studio Identity Header (Portrait Avatar + Display Name)
  y += 42;
  const avSize = 112;
  ctx.save();
  drawRoundedRectPath(ctx, innerX, y, avSize, avSize, 24);
  ctx.clip();
  if (portraitImg) {
    drawCoverImage(ctx, portraitImg, innerX, y, avSize, avSize, 'cover');
  } else {
    ctx.fillStyle = profile.avatarHex || '#1F3A3D';
    ctx.fillRect(innerX, y, avSize, avSize);
  }
  ctx.restore();

  const textX = innerX + avSize + 30;
  ctx.fillStyle = theme.ink;
  ctx.font = `700 46px ${sans}`;
  ctx.fillText(profile.displayName.slice(0, 22), textX, y + 46);

  ctx.fillStyle = theme.accent;
  ctx.font = `600 22px ${sans}`;
  ctx.fillText(`fashiontalk.app/@${profile.handle}`, textX, y + 84);

  ctx.fillStyle = theme.muted;
  ctx.font = `500 19px ${sans}`;
  ctx.fillText(`${profile.location}  ·  ${profile.specialty}`.slice(0, 44), textX, y + 114);

  y += avSize + 44;
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.85;
  ctx.font = `400 24px ${sans}`;
  const bioLines = wrapText(ctx, bioStr, innerW, 3);
  bioLines.forEach((line, idx) => {
    ctx.fillText(line, innerX, y + idx * 38);
  });
  ctx.globalAlpha = 1;

  // Signature Palette Strip
  y += bioLines.length * 38 + 26;
  swatches.slice(0, 5).forEach((sw, idx) => {
    const sx = innerX + idx * 54;
    ctx.beginPath();
    ctx.arc(sx + 16, y + 16, 16, 0, Math.PI * 2);
    ctx.fillStyle = sw.hex;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // 3-Column 3:4 Editorial Lookbook Triptych
  const stripY = y + 62;
  const gap = 22;
  const cardW = (innerW - gap * 2) / 3;
  const cardH = 440;
  const previewLooks = looks.slice(0, 3);

  for (let i = 0; i < 3; i++) {
    const cx = innerX + i * (cardW + gap);
    ctx.save();
    drawRoundedRectPath(ctx, cx, stripY, cardW, cardH, 16);
    ctx.clip();
    ctx.fillStyle = theme.surface;
    ctx.fillRect(cx, stripY, cardW, cardH);

    const look = previewLooks[i];
    if (look) {
      try {
        const vis = resolveArtDirectionVisual(look);
        const img = await loadImage(vis.imageUrl);
        drawCoverImage(ctx, img, cx, stripY, cardW, cardH, 'cover');
      } catch {
        ctx.fillStyle = look.dna.palette[0]?.hex || profile.avatarHex;
        ctx.fillRect(cx, stripY, cardW, cardH);
      }
    } else {
      ctx.fillStyle = swatches[i % swatches.length]?.hex || theme.surface;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(cx, stripY, cardW, cardH);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  const footLineY = height - pad - 118;
  ctx.fillStyle = theme.border;
  ctx.fillRect(innerX, footLineY, innerW, 1.5);

  const footY = height - pad - 56;
  ctx.fillStyle = theme.ink;
  ctx.font = `600 22px ${sans}`;
  ctx.fillText(`@${profile.handle}`, innerX, footY);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.muted;
  ctx.font = `500 18px ${sans}`;
  ctx.fillText(`${profile.handle}.fashiontalk.app`, width - innerX, footY);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

/**
 * V1.1 Viral Before -> After Iteration Card PNG Renderer (1440 x 1080):
 * Side-by-side comparison of v1 Original vs v2+ Iteration with real color shift,
 * plain-language design changes, and fashiontalk.app share attribution ($0 cost).
 */
export async function renderIterationComparisonCard(
  originalLook: FashionDesign,
  updatedLook: FashionDesign,
  versionNum: number,
  locale: Locale,
): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1440;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const sans = '"Plus Jakarta Sans", "Noto Sans SC", -apple-system, sans-serif';

  // Luminous Gallery Backdrop
  ctx.fillStyle = '#FCFBFA';
  ctx.fillRect(0, 0, width, height);

  const pad = 56;
  const innerW = width - pad * 2;

  // Header
  ctx.fillStyle = '#8A867E';
  ctx.font = `600 17px ${sans}`;
  ctx.fillText(
    locale === 'zh'
      ? `FASHION TALK  ·  设计改款对比（v1 原版 → v${versionNum}）`
      : locale === 'es'
        ? `FASHION TALK  ·  ITERACIÓN DE DISEÑO (v1 → v${versionNum})`
        : `FASHION TALK  ·  DESIGN ITERATION (v1 ORIGINAL → v${versionNum})`,
    pad,
    pad + 18,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#B54332';
  ctx.font = `600 17px ${sans}`;
  ctx.fillText(updatedLook.authorHandle, width - pad, pad + 18);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#111111';
  ctx.font = `700 40px ${sans}`;
  const headline = locale === 'zh' ? updatedLook.title : updatedLook.titleEn;
  ctx.fillText(headline.slice(0, 42), pad, pad + 72);

  // Side-by-side 3:4 Frames
  const stageY = pad + 104;
  const gap = 36;
  const panelW = Math.floor((innerW - gap) / 2);
  const panelH = 660;

  // LEFT: v1 Original Photo
  const origVis = resolveArtDirectionVisual(originalLook);
  ctx.save();
  drawRoundedRectPath(ctx, pad, stageY, panelW, panelH, 20);
  ctx.clip();
  ctx.fillStyle = '#EFECE6';
  ctx.fillRect(pad, stageY, panelW, panelH);
  try {
    const origImg = await loadImage(origVis.imageUrl);
    drawCoverImage(ctx, origImg, pad, stageY, panelW, panelH, 'cover');
  } catch {
    // fallback flat sketch
    const svg = buildGarmentSvgMarkup(originalLook.dna, 'cmp-orig', { showSpecs: false, backdropMood: 'paper' });
    const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    drawCoverImage(ctx, img, pad + 20, stageY + 20, panelW - 40, panelH - 40, 'contain');
  }
  ctx.restore();

  // Left Pill
  drawRoundedRectPath(ctx, pad + 20, stageY + 20, 140, 38, 19);
  ctx.fillStyle = 'rgba(17,17,17,0.82)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(locale === 'zh' ? 'v1 原版' : 'v1 Original', pad + 42, stageY + 45);

  // RIGHT: v2+ Iteration (Custom photo if changed, else Live Flat Sketch on warm gallery board!)
  const rightX = pad + panelW + gap;
  const hasCustomNewPhoto = Boolean(
    updatedLook.customImageUrl && updatedLook.customImageUrl !== originalLook.customImageUrl,
  );
  ctx.save();
  drawRoundedRectPath(ctx, rightX, stageY, panelW, panelH, 20);
  ctx.clip();
  ctx.fillStyle = '#F6F4EF';
  ctx.fillRect(rightX, stageY, panelW, panelH);
  if (hasCustomNewPhoto && updatedLook.customImageUrl) {
    try {
      const nextImg = await loadImage(updatedLook.customImageUrl);
      drawCoverImage(ctx, nextImg, rightX, stageY, panelW, panelH, 'cover');
    } catch {
      const svg = buildGarmentSvgMarkup(updatedLook.dna, 'cmp-next', { showSpecs: true, backdropMood: 'paper' });
      const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      drawCoverImage(ctx, img, rightX + 24, stageY + 24, panelW - 48, panelH - 48, 'contain');
    }
  } else {
    const svg = buildGarmentSvgMarkup(updatedLook.dna, 'cmp-next', { showSpecs: true, backdropMood: 'paper' });
    const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    drawCoverImage(ctx, img, rightX + 24, stageY + 24, panelW - 48, panelH - 48, 'contain');
  }
  ctx.restore();
  drawRoundedRectPath(ctx, rightX, stageY, panelW, panelH, 20);
  ctx.strokeStyle = 'rgba(17,17,17,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Right Pill
  drawRoundedRectPath(ctx, rightX + 20, stageY + 20, 190, 38, 19);
  ctx.fillStyle = '#B54332';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(
    locale === 'zh' ? `v${versionNum} 我的改款` : locale === 'es' ? `v${versionNum} Mi Versión` : `v${versionNum} My Iteration`,
    rightX + 40,
    stageY + 45,
  );

  // Bottom Summary Bar: Color Shift + Plain-Language Diffs
  const diffY = stageY + panelH + 38;
  const diffs = computeGarmentDiff(originalLook.dna, updatedLook.dna, locale);
  const origHex = originalLook.dna.palette[0]?.hex || '#1F3A3D';
  const nextHex = updatedLook.dna.palette[0]?.hex || '#D8CEBE';

  // Color shift dots
  ctx.beginPath();
  ctx.arc(pad + 18, diffY + 18, 18, 0, Math.PI * 2);
  ctx.fillStyle = origHex;
  ctx.fill();
  ctx.fillStyle = '#8A867E';
  ctx.font = `600 20px ${sans}`;
  ctx.fillText('→', pad + 48, diffY + 25);
  ctx.beginPath();
  ctx.arc(pad + 94, diffY + 18, 18, 0, Math.PI * 2);
  ctx.fillStyle = nextHex;
  ctx.fill();
  ctx.strokeStyle = 'rgba(17,17,17,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Diff chips text
  const diffSummary =
    diffs.length > 0
      ? diffs
          .slice(0, 3)
          .map((d) => `${d.fieldLabel}: ${d.after}`)
          .join('   ·   ')
      : updatedLook.voiceQuote.slice(0, 80);

  ctx.fillStyle = '#111111';
  ctx.font = `500 21px ${sans}`;
  ctx.fillText(diffSummary.slice(0, 86), pad + 134, diffY + 25);

  // Footer
  const footY = height - 46;
  ctx.fillStyle = 'rgba(17,17,17,0.08)';
  ctx.fillRect(pad, footY - 46, innerW, 1.5);

  ctx.fillStyle = '#5C5954';
  ctx.font = `500 18px ${sans}`;
  ctx.fillText(
    locale === 'zh'
      ? `改款灵感：“${updatedLook.voiceQuote.slice(0, 56)}”`
      : `“${updatedLook.voiceQuote.slice(0, 68)}”`,
    pad,
    footY,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#111111';
  ctx.font = `600 19px ${sans}`;
  ctx.fillText('FASHIONTALK.APP', width - pad, footY);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

/**
 * V2.0 "Will It Drag?" (158cm vs 175cm) Viral 4:5 (1080x1350) Comparison Card Renderer:
 * Visualizes side-by-side hem clearance, ankle/floor threshold, size recommendation,
 * and return-risk verdict for RedNote / TikTok / IG / X sharing ($0 API cost).
 */
export async function renderWillItDragCard(
  design: FashionDesign,
  heightACm: number,
  heightBCm: number,
  locale: Locale,
): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const sans = '"Plus Jakarta Sans", "Noto Sans SC", -apple-system, sans-serif';
  const pad = 64;
  const innerW = width - pad * 2;

  const fitA = evaluateGarmentFit(
    design,
    { heightCm: heightACm, unit: 'cm', build: heightACm <= 161 ? 'petite' : 'balanced', fitPref: 'relaxed' },
    locale,
  );
  const fitB = evaluateGarmentFit(
    design,
    { heightCm: heightBCm, unit: 'cm', build: heightBCm >= 176 ? 'tall' : 'balanced', fitPref: 'relaxed' },
    locale,
  );

  // Neutral Museum Stone gallery canvas
  ctx.fillStyle = '#F2F1ED';
  ctx.fillRect(0, 0, width, height);

  // Top Header Badge
  drawRoundedRectPath(ctx, pad, 56, 360, 40, 20);
  ctx.fillStyle = '#141416';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 15px ${sans}`;
  ctx.fillText(
    locale === 'zh'
      ? `拖地实测 · ${heightACm}cm vs ${heightBCm}cm`
      : locale === 'es'
        ? `¿ARRASTRARÁ? · ${heightACm}cm vs ${heightBCm}cm`
        : `WILL IT DRAG? · ${heightACm}cm vs ${heightBCm}cm`,
    pad + 22,
    82,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6E6B65';
  ctx.font = `500 17px ${sans}`;
  ctx.fillText(`${design.authorHandle} · ${design.dna.fabrics[0]?.weightGsm ?? 220} GSM`, width - pad, 82);
  ctx.textAlign = 'left';

  // Garment Title
  const titleStr = locale === 'zh' ? design.title : design.titleEn || design.title;
  ctx.fillStyle = '#141416';
  ctx.font = `700 40px ${sans}`;
  const titleLines = wrapText(ctx, titleStr, innerW, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, pad, 146 + idx * 48);
  });

  // Main Stage: Left = Garment Lookbook Photo (360px), Right = Dual Height Hem Gauge (564px)
  const stageY = 166 + (titleLines.length - 1) * 48;
  const stageH = 820;
  const photoW = 350;
  const gaugeX = pad + photoW + 28;
  const gaugeW = innerW - photoW - 28;

  // Left Garment Photo Card
  const vis = resolveArtDirectionVisual(design);
  ctx.save();
  drawRoundedRectPath(ctx, pad, stageY, photoW, stageH, 24);
  ctx.clip();
  ctx.fillStyle = '#E6E4DE';
  ctx.fillRect(pad, stageY, photoW, stageH);
  try {
    const img = await loadImage(vis.imageUrl);
    drawCoverImage(ctx, img, pad, stageY, photoW, stageH, 'cover');
  } catch {
    const svg = buildGarmentSvgMarkup(design.dna, 'drag-card', { showSpecs: false, backdropMood: 'paper' });
    const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    drawCoverImage(ctx, img, pad + 20, stageY + 20, photoW - 40, stageH - 40, 'contain');
  }
  ctx.restore();

  // Model reference badge on photo
  drawRoundedRectPath(ctx, pad + 18, stageY + stageH - 58, 224, 40, 20);
  ctx.fillStyle = 'rgba(20,20,22,0.82)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 14px ${sans}`;
  ctx.fillText(
    locale === 'zh' ? '拍摄参考：180cm 模特' : 'Studio Ref: 180cm (5\'11")',
    pad + 34,
    stageY + stageH - 33,
  );

  // Right Dual-Frame Hem Clearance Board
  drawRoundedRectPath(ctx, gaugeX, stageY, gaugeW, stageH, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,20,22,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const floorY = stageY + stageH - 130;
  const shoulderBaseY = stageY + 135;
  const maxBodySpan = floorY - shoulderBaseY;

  // Reference anatomical lines (Knee / Mid-Calf / Ankle / Floor)
  const zones = [
    { ratio: 0.62, label: locale === 'zh' ? '膝盖线' : locale === 'es' ? 'Rodilla' : 'Knee' },
    { ratio: 0.78, label: locale === 'zh' ? '小腿中' : locale === 'es' ? 'Pantorrilla' : 'Mid-Calf' },
    { ratio: 0.92, label: locale === 'zh' ? '脚踝警戒线' : locale === 'es' ? 'Tobillo' : 'Ankle Alert' },
    { ratio: 1.0, label: locale === 'zh' ? '地面 (0cm)' : locale === 'es' ? 'Suelo' : 'Floor (0cm)' },
  ];

  zones.forEach((z) => {
    const zy = shoulderBaseY + maxBodySpan * z.ratio;
    ctx.save();
    ctx.setLineDash(z.ratio === 1 ? [] : [6, 6]);
    ctx.strokeStyle = z.ratio >= 0.92 ? 'rgba(181,67,50,0.35)' : 'rgba(20,20,22,0.12)';
    ctx.lineWidth = z.ratio === 1 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(gaugeX + 26, zy);
    ctx.lineTo(gaugeX + gaugeW - 26, zy);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = z.ratio >= 0.92 ? '#B54332' : '#858078';
    ctx.font = `600 13px ${sans}`;
    ctx.fillText(z.label, gaugeX + 28, zy - 8);
  });

  const primaryHex = design.dna.palette[0]?.hex || '#1F3A3D';

  const drawFrameCol = (
    colCenterX: number,
    hCm: number,
    fitRes: ReturnType<typeof evaluateGarmentFit>,
  ) => {
    // Scale silhouette proportionally around 175cm reference, anchored to floorY
    const relScale = Math.min(1.06, Math.max(0.84, hCm / 175));
    const bodySpan = maxBodySpan * relScale;
    const topShoulderY = floorY - bodySpan;
    const hemY = Math.min(floorY + 12, topShoulderY + bodySpan * Math.min(1.03, fitRes.hemRatioBuyer));
    const clearanceCm = Math.max(0, Math.round(((floorY - hemY) / bodySpan) * (hCm * 0.81)));
    const drags = fitRes.hemRatioBuyer >= 0.94 || clearanceCm <= 5;

    // Header label
    ctx.textAlign = 'center';
    ctx.fillStyle = '#141416';
    ctx.font = `700 24px ${sans}`;
    ctx.fillText(`${hCm} cm`, colCenterX, stageY + 52);
    ctx.fillStyle = '#6E6B65';
    ctx.font = `500 15px ${sans}`;
    ctx.fillText(`${cmToFeetInches(hCm)} · Size ${fitRes.recommendedSize}`, colCenterX, stageY + 78);

    // Head + body axis silhouette
    ctx.beginPath();
    ctx.arc(colCenterX, topShoulderY - 24, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#D8D4CC';
    ctx.fill();

    // Full body reference column
    drawRoundedRectPath(ctx, colCenterX - 24, topShoulderY, 48, bodySpan, 24);
    ctx.fillStyle = '#EFECE6';
    ctx.fill();

    // Garment drape block from shoulder to hemY
    const garmentH = Math.max(44, hemY - topShoulderY);
    drawRoundedRectPath(ctx, colCenterX - 54, topShoulderY, 108, garmentH, 16);
    ctx.fillStyle = primaryHex;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Hem line marker
    ctx.strokeStyle = drags ? '#B54332' : '#2E6A4F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(colCenterX - 66, hemY);
    ctx.lineTo(colCenterX + 66, hemY);
    ctx.stroke();

    // Status pill at bottom of gauge
    const pillW = 204;
    drawRoundedRectPath(ctx, colCenterX - pillW / 2, floorY + 24, pillW, 68, 16);
    ctx.fillStyle = drags ? 'rgba(181,67,50,0.10)' : 'rgba(46,106,79,0.10)';
    ctx.fill();

    ctx.fillStyle = drags ? '#B54332' : '#2E6A4F';
    ctx.font = `700 16px ${sans}`;
    const statusText = drags
      ? locale === 'zh'
        ? '⚠️ 易压身高 / 近脚踝'
        : locale === 'es'
          ? '⚠️ Cerca del Tobillo'
          : '⚠️ Ankle / Drag Risk'
      : locale === 'zh'
        ? `✓ 离地约 ${clearanceCm}cm 安全`
        : locale === 'es'
          ? `✓ Libre ${clearanceCm}cm`
          : `✓ ${clearanceCm}cm Floor Clear`;
    ctx.fillText(statusText, colCenterX, floorY + 52);

    ctx.fillStyle = '#4E4B46';
    ctx.font = `500 13.5px ${sans}`;
    ctx.fillText(`${fitRes.hemZoneBuyerLabel} · ${fitRes.confidenceScore}%`, colCenterX, floorY + 76);
    ctx.textAlign = 'left';
  };

  drawFrameCol(gaugeX + gaugeW * 0.31, heightACm, fitA);
  drawFrameCol(gaugeX + gaugeW * 0.73, heightBCm, fitB);

  // Bottom Verdict Card
  const verdictY = stageY + stageH + 28;
  drawRoundedRectPath(ctx, pad, verdictY, innerW, 134, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const deltaBetweenFrames = Math.abs(fitA.hemDeltaCm - fitB.hemDeltaCm);
  const verdictHeadline =
    locale === 'zh'
      ? `同一件版型在 ${heightACm}cm 身上的视觉衣摆比 ${heightBCm}cm 低约 ${Math.max(4, deltaBetweenFrames)}cm`
      : locale === 'es'
        ? `En ${heightACm}cm el bajo cae ~${Math.max(4, deltaBetweenFrames)}cm más abajo que en ${heightBCm}cm`
        : `On ${heightACm}cm (${cmToFeetInches(heightACm)}), this hem sits ~${Math.max(4, deltaBetweenFrames)}cm lower proportionally than on ${heightBCm}cm`;

  ctx.fillStyle = '#141416';
  ctx.font = `700 21px ${sans}`;
  ctx.fillText(verdictHeadline.slice(0, 72), pad + 28, verdictY + 46);

  ctx.fillStyle = '#5C5954';
  ctx.font = `500 17px ${sans}`;
  const subVerdict = fitA.watchOuts[0] || fitA.verdictSummary;
  const subLines = wrapText(ctx, subVerdict, innerW - 56, 2);
  subLines.forEach((ln, idx) => {
    ctx.fillText(ln, pad + 28, verdictY + 80 + idx * 24);
  });

  // Footer Brand Bar
  const footY = height - 42;
  ctx.fillStyle = '#6E6B65';
  ctx.font = `500 16px ${sans}`;
  ctx.fillText(
    locale === 'zh'
      ? '零算力成本身形物理引擎 · 买前测清真实衣长'
      : 'Zero-Burn Fit Physics · Check Real Proportions Before You Buy',
    pad,
    footY,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#141416';
  ctx.font = `700 18px ${sans}`;
  ctx.fillText(
    `${CREATOR_CONFIG.siteUrl}/look/${design.slug || design.issueCode.toLowerCase()}`,
    width - pad,
    footY,
  );
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}
