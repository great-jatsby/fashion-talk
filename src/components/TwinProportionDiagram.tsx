import React, { useMemo } from 'react';
import { pick } from '../data/i18n';
import {
  computeTwinProportionGeometry,
  TwinFigureGeometry,
  TwinFigureInput,
} from '../engine/proportionDiagram';
import type { StoreFitCategory } from '../engine/urlSpecCodecs';
import type { Locale } from '../types/fashion';

interface TwinProportionDiagramProps {
  garmentLengthCm: number;
  category: StoreFitCategory;
  left: TwinFigureInput;
  right: TwinFigureInput;
  badgeText?: string;
  locale: Locale;
}

/**
 * Interactive Haute-Couture Twin Silhouette & Hem-Line Vector Ruler:
 * Updates live at 60fps as shoppers slide height or garment length inside `/fit` and `/duel`,
 * making exact hem drop & floor clearance visually obvious in <0.5 seconds.
 */
export const TwinProportionDiagram: React.FC<TwinProportionDiagramProps> = ({
  garmentLengthCm,
  category,
  left,
  right,
  badgeText,
  locale,
}) => {
  const geom = useMemo(
    () =>
      computeTwinProportionGeometry({
        boxX: 0,
        boxY: 0,
        boxW: 540,
        boxH: 236,
        garmentLengthCm,
        category,
        left,
        right,
      }),
    [garmentLengthCm, category, left, right],
  );

  const renderFigure = (fig: TwinFigureGeometry) => {
    const cx = fig.centerX;
    const sh = fig.shoulderHalfW;
    const hm = fig.hemHalfW;
    const labelY = Math.min(geom.floorY - 6, Math.max(fig.shoulderY + 18, fig.hemY - 6));

    return (
      <g key={fig.title + cx}>
        <text
          x={cx}
          y={22}
          textAnchor="middle"
          fill="currentColor"
          fontSize="11.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight={700}
        >
          {fig.title}
        </text>
        <line
          x1={cx - 24}
          y1={fig.crownY}
          x2={cx + 24}
          y2={fig.crownY}
          stroke="currentColor"
          strokeOpacity={0.22}
          strokeWidth={1}
          strokeDasharray="2 3"
        />
        <circle
          cx={cx}
          cy={fig.headCy}
          r={fig.headRadius}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.55}
          strokeWidth={1.35}
        />
        <line
          x1={cx}
          y1={fig.headCy + fig.headRadius}
          x2={cx}
          y2={geom.floorY}
          stroke="currentColor"
          strokeOpacity={0.14}
          strokeWidth={1}
        />
        <path
          d={`M ${cx - sh * 0.85} ${fig.shoulderY} L ${cx + sh * 0.85} ${fig.shoulderY} L ${cx + sh * 0.62} ${fig.waistY} L ${cx + sh * 0.78} ${fig.hipY} L ${cx + 8.5} ${fig.kneeY} L ${cx + 7} ${geom.floorY} M ${cx - sh * 0.85} ${fig.shoulderY} L ${cx - sh * 0.62} ${fig.waistY} L ${cx - sh * 0.78} ${fig.hipY} L ${cx - 8.5} ${fig.kneeY} L ${cx - 7} ${geom.floorY}`}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.3}
          strokeWidth={1.15}
        />
        <line
          x1={cx - 17}
          y1={fig.kneeY}
          x2={cx + 17}
          y2={fig.kneeY}
          stroke="currentColor"
          strokeOpacity={0.2}
          strokeWidth={0.9}
          strokeDasharray="2 2"
        />
        <path
          d={`M ${cx - sh} ${fig.shoulderY} L ${cx + sh} ${fig.shoulderY} L ${cx + hm} ${fig.hemY} L ${cx - hm} ${fig.hemY} Z`}
          fill={fig.accentHex}
          fillOpacity={0.2}
          stroke={fig.accentHex}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <line
          x1={cx - hm - 11}
          y1={fig.hemY}
          x2={cx + hm + 11}
          y2={fig.hemY}
          stroke={fig.accentHex}
          strokeWidth={2.2}
        />
        {fig.sublabel && (
          <text
            x={cx}
            y={labelY}
            textAnchor="middle"
            fill={fig.accentHex}
            fontSize="10.5"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontWeight={700}
          >
            {fig.sublabel}
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="rounded-2xl ft-wash p-3 space-y-1.5 select-none">
      <div className="flex items-center justify-between gap-2 px-1 text-[10.5px] font-mono-tech ft-muted">
        <span>
          {pick(locale, {
            en: `LIVE PROPORTION RULER · ${garmentLengthCm}CM ${category.toUpperCase()}`,
            es: `ESCALA DE CAÍDA EN VIVO · ${garmentLengthCm}CM`,
            zh: `实时双人衣长落点比例尺 · ${garmentLengthCm}CM`,
          })}
        </span>
        {badgeText && <span className="text-[var(--ink)] font-semibold">{badgeText}</span>}
      </div>
      <svg
        viewBox="0 0 540 236"
        className="w-full h-auto max-h-[220px] block text-[var(--ink)]"
        role="img"
        aria-label="Side-by-side garment hem proportion ruler"
      >
        <line
          x1={32}
          y1={geom.floorY}
          x2={508}
          y2={geom.floorY}
          stroke="currentColor"
          strokeOpacity={0.35}
          strokeWidth={1.3}
        />
        <text
          x={34}
          y={geom.floorY + 17}
          fill="currentColor"
          fillOpacity={0.55}
          fontSize="9.5"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {pick(locale, {
            en: '0 CM FLOOR DATUM',
            es: '0 CM SUELO',
            zh: '0 CM 地面基准线',
          })}
        </text>
        <line
          x1={geom.left.centerX}
          y1={geom.left.hemY}
          x2={geom.right.centerX}
          y2={geom.right.hemY}
          stroke="#A64636"
          strokeOpacity={0.55}
          strokeWidth={1.3}
          strokeDasharray="5 4"
        />
        {renderFigure(geom.left)}
        {renderFigure(geom.right)}
      </svg>
    </div>
  );
};
