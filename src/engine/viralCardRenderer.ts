/**
 * Lazy-Loaded 4:5 (1080×1350) Viral Social Share Card Canvas 2D Renderers
 *
 * Loaded on-demand ONLY when a user clicks "Save 4:5 PNG" inside `/twin`, `/capsule`, or `/fit`,
 * keeping 100% of Canvas 2D drawing code and image loaders off the critical boot & modal bundles!
 */

import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import { Locale } from '../types/fashion';
import type { HeightCityCapsuleResult } from './capsuleEngine';
import type { BestieDuelResult } from './duelEngine';
import type { SilhouettePassport } from './fitPassportEngine';
import { cmToFeetInches } from './fitPhysics';
import type { StoreFitVerdictResult } from './storeFitVerdictEngine';
import { resolveArtDirectionVisual } from './visualDirector';

export async function renderFitPassportPng(
  passport: SilhouettePassport,
  locale: Locale,
): Promise<string> {
  if (typeof document === 'undefined') return '';
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F2F1ED';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FAF9F7';
  ctx.beginPath();
  ctx.roundRect(48, 48, W - 96, H - 96, 36);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,24,26,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#A64636';
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`FASHION TALK · SILHOUETTE PASSPORT · ${passport.code}`, 104, 132);

  ctx.fillStyle = '#18181A';
  ctx.font = '600 62px Georgia, "Noto Serif SC", serif';
  const headline = passport.displayName
    ? `${passport.displayName} · ${passport.heightCm} cm`
    : passport.heightFormatted;
  ctx.fillText(headline, 104, 224);

  ctx.fillStyle = '#55534E';
  ctx.font = '500 34px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(passport.archetypeTitle, 104, 282);

  const boxes = [
    {
      label: pick(locale, { en: 'CROPPED JACKET', es: 'CHAQUETA CORTA', zh: '短夹克黄金衣长' }),
      val: `${passport.croppedSweetCm[0]}–${passport.croppedSweetCm[1]} cm`,
      accent: '#18181A',
    },
    {
      label: pick(locale, { en: 'GOLDEN MIDI COAT', es: 'ABRIGO MIDI IDEAL', zh: '中长风衣显高甜区' }),
      val: `${passport.midiSweetCm[0]}–${passport.midiSweetCm[1]} cm`,
      accent: '#2D5944',
    },
    {
      label: pick(locale, { en: 'NO-DRAG MAXI CEILING', es: 'LÍMITE MAXI SEGURO', zh: '不拖地极限安全上限' }),
      val: `≤ ${passport.maxiSafeCeilingCm} cm`,
      accent: '#A64636',
    },
  ];

  boxes.forEach((b, idx) => {
    const y = 348 + idx * 176;
    ctx.fillStyle = '#EFECE5';
    ctx.beginPath();
    ctx.roundRect(104, y, W - 208, 148, 24);
    ctx.fill();

    ctx.fillStyle = '#6E6960';
    ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(b.label, 144, y + 54);

    ctx.fillStyle = b.accent;
    ctx.font = '700 48px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(b.val, 144, y + 114);
  });

  ctx.fillStyle = '#6E6960';
  ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: `IDEAL FABRIC WEIGHT: ${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]} GSM · TOP MATCHES`,
      es: `GRAMAJE IDEAL: ${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]} GSM · TOP MATCHES`,
      zh: `推荐不压身克重：${passport.idealGsmRange[0]}–${passport.idealGsmRange[1]} GSM · 高匹配版型`,
    }),
    104,
    936,
  );

  passport.topMatches.slice(0, 2).forEach((m, idx) => {
    const y = 972 + idx * 82;
    const title = getLocalizedTitle(m.design, locale).slice(0, 32);
    ctx.fillStyle = '#18181A';
    ctx.font = '500 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`• ${title}  (${m.recommendedSize} · ${m.fitScore}% Fit)`, 104, y + 36);
  });

  ctx.fillStyle = '#18181A';
  ctx.beginPath();
  ctx.roundRect(104, 1172, W - 208, 86, 43);
  ctx.fill();

  ctx.fillStyle = '#FAF9F7';
  ctx.font = '600 25px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('Test & compare your height → fashiontalk.app/twin', 148, 1224);

  return canvas.toDataURL('image/png');
}

export async function renderCapsuleMoodboardPng(
  capsule: HeightCityCapsuleResult,
  locale: Locale,
): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#F3F1EC';
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = 'rgba(24, 24, 26, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, 996, 1266);

  ctx.fillStyle = '#18181A';
  ctx.beginPath();
  ctx.roundRect(76, 78, 250, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#FAF9F7';
  ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(capsule.capsuleCode, 100, 107);

  ctx.fillStyle = '#A64636';
  ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `${capsule.avgFitScore}% FIT · ${capsule.avgThermalScore}% GSM COMFORT`,
    350,
    107,
  );

  ctx.fillStyle = '#18181A';
  ctx.font = '600 48px Georgia, "Cormorant Garamond", serif';
  ctx.fillText(capsule.headline.slice(0, 40), 76, 184);

  ctx.fillStyle = '#5B5750';
  ctx.font = '400 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(capsule.subline.slice(0, 74), 76, 226);

  const loadImg = (src: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const imgs = await Promise.all(
    capsule.pieces.map((p) => {
      const vis = resolveArtDirectionVisual(p.design);
      return loadImg(vis.imageUrl);
    }),
  );

  capsule.pieces.forEach((piece, idx) => {
    const x = 76 + idx * 316;
    const y = 268;
    const w = 296;
    const h = 420;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h + 178, 22);
    ctx.fill();

    const img = imgs[idx];
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 12, w - 24, h - 12, 14);
      ctx.clip();
      const scale = Math.max((w - 24) / img.width, (h - 12) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, x + 12 + (w - 24 - dw) / 2, y + 12, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = piece.design.dna.palette[0]?.hex || '#D8CEBE';
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 12, w - 24, h - 12, 14);
      ctx.fill();
    }

    ctx.fillStyle = '#A64636';
    ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(piece.slotLabel.slice(0, 24), x + 20, y + h + 38);

    ctx.fillStyle = '#18181A';
    ctx.font = '600 22px Georgia, serif';
    ctx.fillText(getLocalizedTitle(piece.design, locale).slice(0, 18), x + 20, y + h + 74);

    ctx.fillStyle = '#2D5944';
    ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `${piece.recommendedSize} · ${piece.fitScore}% Fit · ${piece.weightGsm}g`,
      x + 20,
      y + h + 112,
    );

    ctx.fillStyle = '#7E7A72';
    ctx.font = '400 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`${piece.design.authorHandle} · ${piece.hemZoneLabel}`, x + 20, y + h + 146);
  });

  ctx.fillStyle = '#18181A';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: 'CAPSULE CHROMATIC HARMONY',
      es: 'ARMONÍA CROMÁTICA DE CÁPSULA',
      zh: '胶囊衣橱色彩和谐度色卡',
    }),
    76,
    938,
  );

  capsule.harmonySwatches.forEach((hex, idx) => {
    const sx = 76 + idx * 140;
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(sx, 958, 124, 54, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,24,26,0.14)';
    ctx.stroke();
    ctx.fillStyle = '#55534E';
    ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(hex, sx + 14, 1034);
  });

  ctx.fillStyle = '#18181A';
  ctx.beginPath();
  ctx.roundRect(76, 1140, 928, 96, 48);
  ctx.fill();

  ctx.fillStyle = '#FAF9F7';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: `Build your ${capsule.spec.heightCm}cm height-calibrated capsule → fashiontalk.app/capsule`,
      es: `Crea tu cápsula para tu altura → fashiontalk.app/capsule`,
      zh: `10 秒生成你的身高×城市防踩雷胶囊衣橱 → fashiontalk.app/capsule`,
    }),
    118,
    1197,
  );

  return canvas.toDataURL('image/png');
}

/**
 * Blitzscaling Viral Loop #4 — 1080×1350 (4:5) "Store Model vs Me" Visual Hem-Ruler Verdict Card PNG!
 * Designed for 1-tap sharing into iMessage, WhatsApp, WeChat, Instagram Stories, and Xiaohongshu.
 */
export async function renderStoreFitVerdictPng(
  verdict: StoreFitVerdictResult,
  locale: Locale,
  winningSizeBadge?: string | null,
): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { spec } = verdict;
  const accent =
    verdict.decision === 'buy'
      ? '#2D5944'
      : verdict.decision === 'tailor'
        ? '#9A6324'
        : '#A64636';

  ctx.fillStyle = '#F2F1ED';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FAF9F7';
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,24,26,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Header Stamp
  ctx.fillStyle = accent;
  ctx.font = '700 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `FASHION TALK · ANY-STORE PROPORTION VERDICT · ${spec.category.toUpperCase()} ${spec.garmentLengthCm}CM`,
    96,
    122,
  );

  if (winningSizeBadge) {
    ctx.fillStyle = '#18181A';
    ctx.beginPath();
    ctx.roundRect(96, 144, 340, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#FAF9F7';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`★ ${winningSizeBadge}`, 118, 171);
  }

  // Main Decision Headline
  const titleY = winningSizeBadge ? 250 : 210;
  ctx.fillStyle = '#18181A';
  ctx.font = '600 54px Georgia, "Noto Serif SC", serif';
  ctx.fillText(verdict.headline.slice(0, 38), 96, titleY);

  ctx.fillStyle = '#55534E';
  ctx.font = '400 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(verdict.summary.slice(0, 68), 96, titleY + 46);

  // Side-by-Side Visual Proportion Ruler Diagram (Store Model vs Buyer)
  const boxY = 330;
  const boxH = 540;
  ctx.fillStyle = '#EFECE5';
  ctx.beginPath();
  ctx.roundRect(96, boxY, W - 192, boxH, 28);
  ctx.fill();

  const floorY = boxY + boxH - 72;
  // Floor baseline
  ctx.strokeStyle = 'rgba(24,24,26,0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(148, floorY);
  ctx.lineTo(W - 148, floorY);
  ctx.stroke();

  ctx.fillStyle = '#7E7A72';
  ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, { en: 'FLOOR LINE · 0 CM', es: 'SUELO · 0 CM', zh: '地面基准线 · 0 CM' }),
    148,
    floorY + 32,
  );

  const drawColumn = (
    centerX: number,
    personHeightCm: number,
    hemRatio: number,
    title: string,
    zoneLabel: string,
    colColor: string,
  ) => {
    const scalePxPerCm = 2.25;
    const totalPx = Math.min(410, personHeightCm * scalePxPerCm);
    const headTopY = floorY - totalPx;
    const shoulderY = headTopY + totalPx * 0.185;
    const garmentPx = Math.min(totalPx * 0.95, (totalPx * 0.815) * Math.min(1.06, hemRatio));
    const hemY = shoulderY + garmentPx;

    // Human silhouette column
    ctx.strokeStyle = 'rgba(24,24,26,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, headTopY + 20, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centerX, headTopY + 38);
    ctx.lineTo(centerX, floorY);
    ctx.stroke();

    // Garment block
    ctx.fillStyle = colColor;
    ctx.globalAlpha = 0.17;
    ctx.beginPath();
    ctx.roundRect(centerX - 68, shoulderY, 136, Math.max(40, hemY - shoulderY), 14);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Hem marker dashed line
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(centerX - 105, hemY);
    ctx.lineTo(centerX + 105, hemY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Labels
    ctx.fillStyle = '#18181A';
    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, centerX, boxY + 46);

    ctx.fillStyle = colColor;
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(zoneLabel, centerX, Math.min(floorY - 12, hemY - 10));
    ctx.textAlign = 'left';
  };

  drawColumn(
    330,
    spec.modelHeightCm,
    verdict.modelHemRatio,
    pick(locale, {
      en: `STORE MODEL · ${spec.modelHeightCm}cm`,
      es: `MODELO TIENDA · ${spec.modelHeightCm}cm`,
      zh: `网店模特 · ${spec.modelHeightCm}cm`,
    }),
    verdict.modelZoneLabel,
    '#55534E',
  );

  drawColumn(
    750,
    spec.viewerHeightCm,
    verdict.buyerHemRatio,
    pick(locale, {
      en: `YOU · ${spec.viewerHeightCm}cm (${cmToFeetInches(spec.viewerHeightCm)})`,
      es: `TÚ · ${spec.viewerHeightCm}cm`,
      zh: `你的上身 · ${spec.viewerHeightCm}cm`,
    }),
    verdict.buyerZoneLabel,
    accent,
  );

  // Alteration / Floor Clearance Card
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(96, 906, W - 192, 184, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,24,26,0.08)';
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  const clearanceHeadline =
    verdict.floorClearanceCm >= 0
      ? pick(locale, {
          en: `FLOOR CLEARANCE: ${verdict.floorClearanceCm} CM ABOVE GROUND (GOLDEN TARGET: ${verdict.goldenTargetCm} CM)`,
          es: `DISTANCIA AL SUELO: ${verdict.floorClearanceCm} CM (IDEAL: ${verdict.goldenTargetCm} CM)`,
          zh: `离地安全余量：${verdict.floorClearanceCm} CM（你的黄金衣长甜区：${verdict.goldenTargetCm} CM）`,
        })
      : pick(locale, {
          en: `DRAG ALERT: SWEEPS FLOOR BY ${Math.abs(verdict.floorClearanceCm)} CM IN FLATS`,
          es: `ALERTA DE ARRASTRE: ${Math.abs(verdict.floorClearanceCm)} CM EN SUELO`,
          zh: `拖地预警：穿平底鞋拖地 ${Math.abs(verdict.floorClearanceCm)} CM（黄金衣长：${verdict.goldenTargetCm} CM）`,
        });
  ctx.fillText(clearanceHeadline.slice(0, 64), 132, 966);

  ctx.fillStyle = '#18181A';
  ctx.font = '500 25px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const ticketText =
    verdict.tailorTicket ||
    pick(locale, {
      en: 'Zero alteration needed — natural hem proportion is balanced for your frame.',
      es: 'Sin arreglo necesario — proporción equilibrada para tu estatura.',
      zh: '无需改短衣长——原版下摆落点正好处于你的显高比例区间。',
    });
  ctx.fillText(ticketText.slice(0, 60), 132, 1028);

  // Footer CTA
  ctx.fillStyle = '#18181A';
  ctx.beginPath();
  ctx.roundRect(96, 1146, W - 192, 92, 46);
  ctx.fill();

  ctx.fillStyle = '#FAF9F7';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: 'Paste any store size chart before buying → fashiontalk.app/fit',
      es: 'Pega cualquier guía de tallas antes de comprar → fashiontalk.app/fit',
      zh: '买前贴尺码 1 秒测拖地与最佳码数 → fashiontalk.app/fit',
    }),
    136,
    1201,
  );

  return canvas.toDataURL('image/png');
}

export async function renderBestieDuelPng(
  duel: BestieDuelResult,
  locale: Locale,
): Promise<string> {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F2F1ED';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FAF9F7';
  ctx.beginPath();
  ctx.roundRect(48, 48, W - 96, H - 96, 36);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,24,26,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#A64636';
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: 'FASHION TALK · BESTIE HEIGHT PROPORTION DUEL',
      es: 'FASHION TALK · DUELO DE ESTATURA ENTRE AMIGAS',
      zh: 'FASHION TALK · 闺蜜身高差同款上身落点 PK',
    }),
    96,
    124,
  );

  const { spec, verdictA, verdictB } = duel;
  ctx.fillStyle = '#18181A';
  ctx.font = '600 50px Georgia, "Times New Roman", serif';
  ctx.fillText(
    `${spec.heightACm}cm vs ${spec.heightBCm}cm · ${spec.garmentLengthCm}cm ${spec.category.toUpperCase()}`,
    96,
    206,
  );

  ctx.fillStyle = '#2D5944';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(duel.compatibilityHeadline.slice(0, 56), 96, 260);

  const boxY = 304;
  const boxH = 564;
  const floorY = boxY + boxH - 46;
  ctx.fillStyle = '#EFECE5';
  ctx.beginPath();
  ctx.roundRect(96, boxY, W - 192, boxH, 28);
  ctx.fill();

  ctx.strokeStyle = 'rgba(24,24,26,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(136, floorY);
  ctx.lineTo(W - 136, floorY);
  ctx.stroke();

  const drawFriend = (
    centerX: number,
    heightCm: number,
    hemRatio: number,
    clearanceCm: number,
    label: string,
    zoneLabel: string,
    colColor: string,
  ) => {
    const bodyPx = Math.round((heightCm / 192) * (boxH - 132));
    const headTopY = floorY - bodyPx;
    const shoulderY = headTopY + Math.round(bodyPx * 0.185);
    const spanPx = floorY - shoulderY;
    const hemY = Math.min(floorY + 18, shoulderY + Math.round(spanPx * Math.min(1.06, hemRatio)));

    ctx.strokeStyle = 'rgba(24,24,26,0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, headTopY + 18, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centerX, headTopY + 36);
    ctx.lineTo(centerX, floorY);
    ctx.stroke();

    ctx.fillStyle = colColor;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.roundRect(centerX - 72, shoulderY, 144, Math.max(40, hemY - shoulderY), 14);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(centerX - 108, hemY);
    ctx.lineTo(centerX + 108, hemY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#18181A';
    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, centerX, boxY + 46);

    ctx.fillStyle = colColor;
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(zoneLabel, centerX, Math.min(floorY - 14, hemY - 10));

    const clrTxt =
      clearanceCm >= 0 ? `+${clearanceCm}cm floor gap` : `Drags ${Math.abs(clearanceCm)}cm`;
    ctx.fillStyle = '#55534E';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(clrTxt, centerX, floorY + 30);
    ctx.textAlign = 'left';
  };

  const labelA = `${(spec.nameA || pick(locale, { en: 'FRIEND A', es: 'AMIGA A', zh: '我' })).toUpperCase()} · ${spec.heightACm}cm (${cmToFeetInches(spec.heightACm)})`;
  const labelB = `${(spec.nameB || pick(locale, { en: 'FRIEND B', es: 'AMIGA B', zh: '闺蜜' })).toUpperCase()} · ${spec.heightBCm}cm (${cmToFeetInches(spec.heightBCm)})`;

  drawFriend(
    330,
    spec.heightACm,
    verdictA.buyerHemRatio,
    verdictA.floorClearanceCm,
    labelA,
    verdictA.buyerZoneLabel,
    verdictA.decision === 'buy' ? '#2D5944' : '#A64636',
  );
  drawFriend(
    750,
    spec.heightBCm,
    verdictB.buyerHemRatio,
    verdictB.floorClearanceCm,
    labelB,
    verdictB.buyerZoneLabel,
    verdictB.decision === 'buy' ? '#2D5944' : '#8C5A1B',
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(96, 906, W - 192, 184, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,24,26,0.08)';
  ctx.stroke();

  ctx.fillStyle = '#A64636';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  const sweetText = duel.sharedSweetSpotCm
    ? pick(locale, {
        en: `SHARED CLOSET SWEET-SPOT: ${duel.sharedSweetSpotCm[0]}–${duel.sharedSweetSpotCm[1]} CM (${duel.absFloorClearanceDiffCm} CM HEM SHIFT)`,
        es: `LARGO COMPARTIBLE IDEAL: ${duel.sharedSweetSpotCm[0]}–${duel.sharedSweetSpotCm[1]} CM`,
        zh: `两人共穿黄金衣长区间：${duel.sharedSweetSpotCm[0]}–${duel.sharedSweetSpotCm[1]} CM（落差 ${duel.absFloorClearanceDiffCm} CM）`,
      })
    : pick(locale, {
        en: `HEM SHIFT: ${duel.absFloorClearanceDiffCm} CM BETWEEN ${spec.heightACm}CM & ${spec.heightBCm}CM`,
        es: `DIFERENCIA DE CAÍDA: ${duel.absFloorClearanceDiffCm} CM`,
        zh: `同款衣长在两人身上落差 ${duel.absFloorClearanceDiffCm} CM · 建议分选 Petite / Tall 版`,
      });
  ctx.fillText(sweetText.slice(0, 62), 132, 968);

  ctx.fillStyle = '#18181A';
  ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(duel.compatibilitySummary.slice(0, 58), 132, 1028);

  ctx.fillStyle = '#18181A';
  ctx.beginPath();
  ctx.roundRect(96, 1146, W - 192, 92, 46);
  ctx.fill();

  ctx.fillStyle = '#FAF9F7';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    pick(locale, {
      en: 'Test your height vs your bestie → fashiontalk.app/duel',
      es: 'Compara tu estatura con tu amiga → fashiontalk.app/duel',
      zh: '测你和闺蜜穿同款的落点差 → fashiontalk.app/duel',
    }),
    136,
    1201,
  );

  return canvas.toDataURL('image/png');
}
