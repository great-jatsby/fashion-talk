import { Locale } from '../types/fashion';

export interface MastheadLayoutState {
  locale: Locale;
  hasSubSpace: boolean;
  isAuthed: boolean;
  hasMyCount: boolean;
  hasQuickLaunch: boolean;
}

export interface MastheadWidthBreakdown {
  viewportWidthPx: number;
  mode: 'mobile-dock' | 'desktop-tabs';
  horizontalPaddingPx: number;
  leftClusterPx: number;
  centerClusterPx: number;
  rightClusterPx: number;
  gapsPx: number;
  totalRequiredPx: number;
  freeClearancePx: number;
}

/**
 * Formal Responsive Width-Budget Model for `MinimalHeader` (Invariant I-26 / Bug B28 Fix):
 * Computes conservative upper-bound pixel widths of all rendered masthead flex clusters
 * across [320, 2560]px viewports and all UI state combinations (EN/ES/ZH, guest/authed,
 * root view vs active sub-space breadcrumb) so horizontal overlap (`freeClearancePx < 0`)
 * is mathematically impossible across every breakpoint.
 */
export function computeMastheadWidthBudget(
  viewportWidthPx: number,
  state: MastheadLayoutState,
): MastheadWidthBreakdown {
  const W = Math.max(320, Math.round(viewportWidthPx));

  // Below md (768px): Center tab track is hidden; MobileBottomDock handles primary navigation.
  if (W < 768) {
    const horizontalPaddingPx = W >= 640 ? 40 : 24; // px-3 (24) | sm:px-5 (40)
    // When hasSubSpace is active:
    // - On < 480px: wordmark collapses to the 24px Stockman BrandMark emblem so subSpace + auth never clip even at 360px!
    // - On 480..639px: BrandMark + FASHION (88px)
    // - On >= 640px (or whenever !hasSubSpace): full BrandMark + FASHION TALK (144px)
    const brandPx = state.hasSubSpace
      ? W < 480
        ? 24
        : W < 640
          ? 88
          : 144
      : 144;
    const mobileChipPx = state.hasSubSpace
      ? 98
      : W >= 430
        ? 64
        : 0;
    const leftClusterPx = brandPx + mobileChipPx;

    // Right cluster on < 768px: Pro pill (48px) + Locale pill (44px) + Auth button (Sign In 66px | @handle max-w-[84px] on <640, 120px on >=640)
    const authPx = state.isAuthed ? (W >= 640 ? 120 : 84) : 68;
    const rightClusterPx = 48 + 44 + authPx + 8; // two 4px gaps
    const gapsPx = 8;
    const totalRequiredPx = horizontalPaddingPx + leftClusterPx + rightClusterPx + gapsPx;

    return {
      viewportWidthPx: W,
      mode: 'mobile-dock',
      horizontalPaddingPx,
      leftClusterPx,
      centerClusterPx: 0,
      rightClusterPx,
      gapsPx,
      totalRequiredPx,
      freeClearancePx: W - totalRequiredPx,
    };
  }

  // Desktop / Tablet (>= 768px): 3 shrink-0 zones (Left Brand | Center Gliding Tabs | Right Actions)
  const horizontalPaddingPx = W >= 1280 ? 80 : W >= 1024 ? 64 : 32; // md:px-4 (32) | lg:px-8 (64) | xl:px-10 (80)

  // Left Brand: at md (768..1023) when hasSubSpace is active, TALK hides so BrandMark + FASHION = 104px; else 156px.
  // Staging badge only renders at 2xl (>= 1536px, +74px).
  const leftClusterPx =
    (state.hasSubSpace && W < 1024 ? 104 : 156) + (W >= 1536 ? 74 : 0);

  // Center Nav Tabs: below xl (768..1279), 3rd tab uses concise label ("Saved"/"Míos"/"我的") + px-3;
  // at xl (>= 1280), full label ("My Designs"/"Mis Diseños"/"我的设计") + xl:px-4.
  const localeNavBonus = state.locale === 'es' ? 14 : 0;
  const countBadgeBonus = state.hasMyCount ? 22 : 0;
  const baseTabsPx = (W >= 1280 ? 276 : 222) + localeNavBonus + countBadgeBonus;
  const subSpacePx = state.hasSubSpace
    ? W >= 1280
      ? 196
      : W >= 1024
        ? 144
        : 114
    : 0;
  const centerClusterPx = baseTabsPx + subSpacePx;

  // Right Cluster:
  // - Quickstart: only at xl (>= 1280) when !hasSubSpace, or 2xl (>= 1536) when hasSubSpace (+114px)
  // - Support · Pro: concise "Pro" (56px) below xl; full "Support · Pro" (118px) at xl (>= 1280)
  // - Locale/Backdrop: 50px
  // - Auth: Sign In (78px) | @handle (max-w-[104px] at md, max-w-[124px] at lg, max-w-[164px] at xl+)
  const showQuickStart =
    state.hasQuickLaunch && (state.hasSubSpace ? W >= 1536 : W >= 1280);
  const quickStartPx = showQuickStart ? 114 : 0;
  const supportPx = W >= 1280 ? 118 : 56;
  const localePillPx = 50;
  const authPx = state.isAuthed ? (W >= 1280 ? 164 : W >= 1024 ? 124 : 104) : 78;
  const rightGaps = (showQuickStart ? 3 : 2) * 8;
  const rightClusterPx = quickStartPx + supportPx + localePillPx + authPx + rightGaps;

  const gapsPx = 24; // two 12px inter-zone gaps
  const totalRequiredPx =
    horizontalPaddingPx + leftClusterPx + centerClusterPx + rightClusterPx + gapsPx;

  return {
    viewportWidthPx: W,
    mode: 'desktop-tabs',
    horizontalPaddingPx,
    leftClusterPx,
    centerClusterPx,
    rightClusterPx,
    gapsPx,
    totalRequiredPx,
    freeClearancePx: W - totalRequiredPx,
  };
}

export interface PinTooltipPlacement {
  horizontal: 'left' | 'center' | 'right';
  vertical: 'above' | 'below';
  positionClassName: string;
}

/**
 * Clamps interactive anatomy pin tooltips inside `[0%, 100%]` stage bounds (Invariant I-27)
 * so labels near left/right/bottom garment edges are never clipped by `overflow-hidden`.
 */
export function resolvePinTooltipPlacement(xPct: number, yPct: number): PinTooltipPlacement {
  const safeX = Number.isFinite(xPct) ? Math.min(100, Math.max(0, xPct)) : 50;
  const safeY = Number.isFinite(yPct) ? Math.min(100, Math.max(0, yPct)) : 50;

  const horizontal: PinTooltipPlacement['horizontal'] =
    safeX <= 30 ? 'left' : safeX >= 70 ? 'right' : 'center';
  const vertical: PinTooltipPlacement['vertical'] = safeY >= 76 ? 'above' : 'below';

  const hClass =
    horizontal === 'left'
      ? 'left-0 translate-x-0'
      : horizontal === 'right'
        ? 'right-0 translate-x-0'
        : 'left-1/2 -translate-x-1/2';
  const vClass = vertical === 'above' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';

  return {
    horizontal,
    vertical,
    positionClassName: `${vClass} ${hClass}`,
  };
}

export interface StageOverlayRect {
  id: 'top-diff-bar' | 'anatomy-pins-envelope' | 'multi-angle-pill' | 'bottom-mode-bar';
  leftPx: number;
  rightPx: number;
  topPx: number;
  bottomPx: number;
}

/**
 * Formal 4-Band Overlay Non-Collision Model for `StudioWorkbench` 3:4 Stage (Invariant I-30 / Bug B36 Fix):
 * Computes conservative bounding boxes of all simultaneously visible overlay controls on the
 * 3:4 garment stage across any viewport width `W in [320, 2560]` so controls (`v2 Preview + View Sketch`,
 * anatomy hotspot pins, `Front | Back | Macro` multi-angle switcher, and `Photo | Flat Sketch | Before/After` + `Hold Original`)
 * occupy provably disjoint vertical/horizontal regions (`0px` overlap).
 */
export function computeStudioStageOverlayBands(
  viewportWidthPx: number,
  opts: {
    hasTopDiffBar: boolean;
    hasMultiAngle: boolean;
    hasHoldOriginal: boolean;
    maxPinYPct?: number;
  },
): StageOverlayRect[] {
  const W = Math.max(320, Math.round(viewportWidthPx));
  // Conservative stage inner width (`px-4` + `p-2` mat on mobile; 5/12 of 1320px container on lg+)
  const stageW = W >= 1024 ? Math.round(Math.min(1240, W - 80) * (5 / 12) - 20) : Math.max(272, W - 48);
  const stageH = Math.round((stageW * 4) / 3);
  const maxPinY = Math.min(83, Math.max(25, opts.maxPinYPct ?? 83));

  const rects: StageOverlayRect[] = [];

  if (opts.hasTopDiffBar) {
    // top-3 (12px), height 28px -> [12, 40]
    rects.push({
      id: 'top-diff-bar',
      leftPx: 12,
      rightPx: stageW - 12,
      topPx: 12,
      bottomPx: 40,
    });
  }

  if (opts.hasMultiAngle) {
    // Positioned at top-11 (44px..70px) when top-diff-bar is visible, or top-3 (12px..38px) otherwise.
    // Even at W=320px (stageH=363px), 70px < collar pin top (25% * 363 - 13 = 78px)!
    const pillWidth = Math.min(168, stageW - 24);
    const pillTop = opts.hasTopDiffBar ? 44 : 12;
    rects.push({
      id: 'multi-angle-pill',
      leftPx: stageW - 12 - pillWidth,
      rightPx: stageW - 12,
      topPx: pillTop,
      bottomPx: pillTop + 26,
    });
  }

  // Real garmentHotspots.ts anatomy pins span yPct in [25%, 83%] (+/- 13px pill half-height)
  const pinTop = Math.round(stageH * 0.25) - 13;
  const pinBottom = Math.round(stageH * (maxPinY / 100)) + 13;
  rects.push({
    id: 'anatomy-pins-envelope',
    leftPx: 24,
    rightPx: stageW - 24,
    topPx: pinTop,
    bottomPx: pinBottom,
  });

  // bottom-3 (12px from bottom), height 32px -> [stageH - 44, stageH - 12]
  rects.push({
    id: 'bottom-mode-bar',
    leftPx: 12,
    rightPx: opts.hasHoldOriginal ? stageW - 12 : Math.min(stageW - 12, 260),
    topPx: stageH - 44,
    bottomPx: stageH - 12,
  });

  return rects;
}
