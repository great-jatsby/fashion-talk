import React from 'react';
import { pick } from '../data/i18n';
import { cmToFeetInches, FitEvaluationResult } from '../engine/fitPhysics';
import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';

interface ProportionVisualizerProps {
  design: FashionDesign;
  profile: UserFitProfile;
  fit: FitEvaluationResult;
  locale: Locale;
}

/**
 * Architectural Dieter-Rams / Totême-inspired Human Scale Proportion Diagram.
 * Visually calibrates how a garment photographed on a 180cm (5'11") runway model
 * actually drapes on the buyer's real height & frame — eliminating #1 cause of returns.
 */
export const ProportionVisualizer: React.FC<ProportionVisualizerProps> = ({
  design,
  profile,
  fit,
  locale,
}) => {
  const primaryHex = design.dna.palette[0]?.hex || '#1F3A3D';

  // SVG coordinate geometry (viewBox 0 0 420 520)
  const floorY = 468;
  const maxHeightPx = 380; // represents 195cm
  const modelH = (180 / 195) * maxHeightPx;
  const buyerH = (profile.heightCm / 195) * maxHeightPx;

  const modelTopY = floorY - modelH;
  const buyerTopY = floorY - buyerH;

  // Shoulder line sits ~19% down from crown of head
  const modelShoulderY = modelTopY + modelH * 0.19;
  const buyerShoulderY = buyerTopY + buyerH * 0.19;

  // Garment hem Y based on biomechanical ratios
  const modelHemY = Math.min(floorY - 4, modelShoulderY + (floorY - modelShoulderY) * fit.hemRatioModel);
  const buyerHemY = Math.min(floorY - 2, buyerShoulderY + (floorY - buyerShoulderY) * fit.hemRatioBuyer);

  // Subtle silhouette width factoring buyer build
  const shoulderWModel = 48;
  const shoulderWBuyer =
    profile.build === 'broad'
      ? 54
      : profile.build === 'petite'
        ? 41
        : profile.build === 'curvy'
          ? 45
          : 47;
  const hemWModel =
    design.dna.silhouette === 'oversized' || design.dna.category === 'dress' ? 68 : 54;
  const hemWBuyer =
    design.dna.silhouette === 'oversized' || design.dna.category === 'dress'
      ? shoulderWBuyer + 20
      : shoulderWBuyer + 8;

  const renderFigure = (
    cx: number,
    topY: number,
    h: number,
    shoulderY: number,
    hemY: number,
    shW: number,
    hmW: number,
    labelTop: string,
    labelSub: string,
    isBuyer: boolean,
  ) => {
    const headR = Math.max(12, h * 0.056);
    const headCy = topY + headR;
    const kneeY = topY + h * 0.72;
    const hipY = topY + h * 0.51;
    const waistY = topY + h * 0.4;

    return (
      <g>
        {/* Top Height Label */}
        <text
          x={cx}
          y={26}
          textAnchor="middle"
          fill={isBuyer ? '#111110' : '#767168'}
          fontSize="11.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight={isBuyer ? 600 : 400}
        >
          {labelTop}
        </text>
        <text
          x={cx}
          y={44}
          textAnchor="middle"
          fill="#767168"
          fontSize="10"
          fontFamily="Instrument Sans, sans-serif"
        >
          {labelSub}
        </text>

        {/* Crown Horizontal Tick */}
        <line
          x1={cx - 32}
          y1={topY}
          x2={cx + 32}
          y2={topY}
          stroke={isBuyer ? '#111110' : '#C9C3B8'}
          strokeWidth="0.8"
          strokeDasharray="2 3"
        />

        {/* Minimal Architectural Human Wireframe */}
        <circle
          cx={cx}
          cy={headCy}
          r={headR}
          fill="none"
          stroke={isBuyer ? '#111110' : '#9B958A'}
          strokeWidth="1.2"
        />
        {/* Neck & Vertical Axis */}
        <line
          x1={cx}
          y1={headCy + headR}
          x2={cx}
          y2={floorY}
          stroke="#E5E0D7"
          strokeWidth="0.75"
        />
        {/* Torso + Legs Hairline */}
        <path
          d={`M ${cx - shW * 0.48} ${shoulderY}
              L ${cx + shW * 0.48} ${shoulderY}
              L ${cx + shW * 0.34} ${waistY}
              L ${cx + (isBuyer && profile.build === 'curvy' ? shW * 0.52 : shW * 0.44)} ${hipY}
              L ${cx + 12} ${kneeY}
              L ${cx + 10} ${floorY}
              M ${cx - shW * 0.48} ${shoulderY}
              L ${cx - shW * 0.34} ${waistY}
              L ${cx - (isBuyer && profile.build === 'curvy' ? shW * 0.52 : shW * 0.44)} ${hipY}
              L ${cx - 12} ${kneeY}
              L ${cx - 10} ${floorY}`}
          fill="none"
          stroke={isBuyer ? '#57534C' : '#B5AFA4'}
          strokeWidth="1"
        />

        {/* Garment Silhouette Drape Overlay */}
        <path
          d={`M ${cx - shW * 0.56} ${shoulderY}
              L ${cx + shW * 0.56} ${shoulderY}
              L ${cx + hmW * 0.52} ${hemY}
              L ${cx - hmW * 0.52} ${hemY} Z`}
          fill={primaryHex}
          fillOpacity={isBuyer ? 0.24 : 0.14}
          stroke={primaryHex}
          strokeWidth={isBuyer ? 1.8 : 1.1}
        />

        {/* Hem Elevation Marker Line */}
        <line
          x1={cx - hmW * 0.62}
          y1={hemY}
          x2={cx + hmW * 0.62}
          y2={hemY}
          stroke={isBuyer && fit.returnRisk !== 'low' ? '#B83324' : '#111110'}
          strokeWidth={isBuyer ? 1.6 : 1}
        />

        {/* Knee Reference Tick */}
        <line
          x1={cx - 24}
          y1={kneeY}
          x2={cx + 28}
          y2={kneeY}
          stroke="#C9C3B8"
          strokeWidth="0.8"
          strokeDasharray="2 2"
        />
        <text
          x={cx + 38}
          y={kneeY + 3}
          fill="#8C867C"
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
        >
          KNEE
        </text>
      </g>
    );
  };

  const buyerLabel =
    profile.unit === 'ft'
      ? `${cmToFeetInches(profile.heightCm)} · ${profile.heightCm}cm`
      : `${profile.heightCm} cm · ${cmToFeetInches(profile.heightCm)}`;

  return (
    <div className="w-full h-full bg-[#FAF8F5] flex flex-col justify-between p-6 select-none">
      <div className="flex items-center justify-between border-b border-[#E5E0D7] pb-3">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#767168]">
            {pick(locale, {
              en: 'PROPORTION CALIBRATION',
              es: 'CALIBRACIÓN DE PROPORCIÓN',
              zh: '身形比例实测对照',
            })}
          </p>
          <p className="text-xs text-[#111110] mt-0.5 font-medium">
            {fit.hemZoneBuyerLabel}
          </p>
        </div>
        <span
          className={`font-mono-tech text-[10px] px-2 py-0.5 border ${
            fit.returnRisk === 'low'
              ? 'border-[#2E5A44]/35 text-[#2E5A44] bg-[#2E5A44]/6'
              : 'border-[#B83324]/35 text-[#B83324] bg-[#B83324]/6'
          }`}
        >
          {fit.hemDeltaCm > 0
            ? `+${fit.hemDeltaCm} cm`
            : fit.hemDeltaCm < 0
              ? `${fit.hemDeltaCm} cm`
              : '0 cm Δ'}
        </span>
      </div>

      <svg
        viewBox="0 0 420 500"
        className="w-full flex-1 max-h-[540px] mx-auto"
        role="img"
        aria-label="Garment proportion calibration comparing 180cm studio model and your height"
      >
        {/* Floor Datum Line */}
        <line x1="24" y1={floorY} x2="396" y2={floorY} stroke="#111110" strokeWidth="1" />
        <text x="26" y={floorY + 16} fill="#767168" fontSize="9" fontFamily="JetBrains Mono, monospace">
          0 CM FLOOR DATUM
        </text>

        {/* Connecting Hem Shift Vector */}
        <line
          x1={124}
          y1={modelHemY}
          x2={296}
          y2={buyerHemY}
          stroke={fit.returnRisk === 'low' ? '#2E5A44' : '#B83324'}
          strokeWidth="1"
          strokeDasharray="4 4"
          opacity="0.7"
        />

        {/* Studio Model (180cm) */}
        {renderFigure(
          124,
          modelTopY,
          modelH,
          modelShoulderY,
          modelHemY,
          shoulderWModel,
          hemWModel,
          '180 CM · 5\'11"',
          pick(locale, { en: 'Studio Model', es: 'Modelo Estudio', zh: '画册模特' }),
          false,
        )}

        {/* Buyer's Actual Frame */}
        {renderFigure(
          296,
          buyerTopY,
          buyerH,
          buyerShoulderY,
          buyerHemY,
          shoulderWBuyer,
          hemWBuyer,
          buyerLabel.toUpperCase(),
          pick(locale, { en: 'Your Frame', es: 'Tu Silueta', zh: '你的真实身形' }),
          true,
        )}
      </svg>

      <div className="pt-3 border-t border-[#E5E0D7] flex items-center justify-between text-[11px] text-[#57534C]">
        <span>{fit.shoulderVerdict}</span>
        <span className="font-mono-tech text-[#111110]">SIZE {fit.recommendedSize}</span>
      </div>
    </div>
  );
};
