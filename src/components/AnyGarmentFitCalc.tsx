import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Ruler } from 'lucide-react';
import { pick } from '../data/i18n';
import { cmToFeetInches, formatHeight } from '../engine/fitPhysics';
import { Locale, UserFitProfile } from '../types/fashion';

interface AnyGarmentFitCalcProps {
  fitProfile: UserFitProfile;
  locale: Locale;
}

type StoreGarmentPreset = 'coat' | 'blazer' | 'dress' | 'top';

const PRESETS: Record<
  StoreGarmentPreset,
  { labelEn: string; labelEs: string; labelZh: string; defaultLenCm: number }
> = {
  coat: { labelEn: 'Coat', labelEs: 'Abrigo', labelZh: '大衣', defaultLenCm: 120 },
  dress: { labelEn: 'Dress', labelEs: 'Vestido', labelZh: '连衣裙', defaultLenCm: 128 },
  blazer: { labelEn: 'Blazer', labelEs: 'Blazer', labelZh: '西装', defaultLenCm: 74 },
  top: { labelEn: 'Knit / Top', labelEs: 'Top', labelZh: '针织/上衣', defaultLenCm: 62 },
};

/**
 * V9 Borderless Any-Store Garment Length Calculator ($0 token cost, offline-ready):
 * Soft tonal surfaces + bespoke hardware sliders — zero harsh wireframe boxes.
 */
export const AnyGarmentFitCalc: React.FC<AnyGarmentFitCalcProps> = ({ fitProfile, locale }) => {
  const [preset, setPreset] = useState<StoreGarmentPreset>('coat');
  const [garmentLenCm, setGarmentLenCm] = useState<number>(120);
  const [modelHeightCm, setModelHeightCm] = useState<number>(178);
  const [hasStretch, setHasStretch] = useState<boolean>(false);

  const calc = useMemo(() => {
    const buyerHpsToFloor = fitProfile.heightCm * 0.815;
    const modelHpsToFloor = modelHeightCm * 0.815;
    const buyerRatio = garmentLenCm / buyerHpsToFloor;
    const modelRatio = garmentLenCm / modelHpsToFloor;
    const relativeDropCm = Math.round((buyerRatio - modelRatio) * buyerHpsToFloor);
    const floorClearanceCm = Math.round(buyerHpsToFloor - garmentLenCm);

    const describeZone = (ratio: number) => {
      if (ratio >= 0.96) {
        return pick(locale, {
          en: 'Floor-Sweeping (Heels Required)',
          es: 'A Ras del Suelo (Requiere Tacón)',
          zh: '接近拖地（需配厚底/高跟）',
        });
      }
      if (ratio >= 0.87) {
        return pick(locale, { en: 'Ankle-Grazing', es: 'Al Tobillo', zh: '及踝长款' });
      }
      if (ratio >= 0.74) {
        return pick(locale, { en: 'Mid-Calf (Clean Midi)', es: 'Media Pantorrilla', zh: '小腿中段（利落中长）' });
      }
      if (ratio >= 0.6) {
        return pick(locale, { en: 'Around the Knee', es: 'A la Rodilla', zh: '膝盖上下' });
      }
      if (ratio >= 0.48) {
        return pick(locale, { en: 'Low-Hip / Upper Thigh', es: 'Cadera Baja', zh: '盖臀 / 大腿上部' });
      }
      if (ratio >= 0.39) {
        return pick(locale, { en: 'Mid-Hip', es: 'Media Cadera', zh: '臀中位置' });
      }
      return pick(locale, { en: 'Cropped / High Waist', es: 'Corto / Cintura Alta', zh: '高腰短款' });
    };

    const floorDragRisk = buyerRatio >= 0.95;
    const overwhelmsFrame = relativeDropCm >= 9 && buyerRatio >= 0.84;
    const tooShortForTall = relativeDropCm <= -7 && buyerRatio < 0.42;

    const riskLevel: 'low' | 'moderate' | 'high' = floorDragRisk
      ? 'high'
      : overwhelmsFrame || tooShortForTall
        ? 'moderate'
        : 'low';

    const verdict = floorDragRisk
      ? pick(locale, {
          en: `High hem-drag risk on ${formatHeight(fitProfile.heightCm, fitProfile.unit)} (${Math.max(0, floorClearanceCm)} cm above floor). Shorten ~${Math.max(6, Math.abs(relativeDropCm))} cm or skip flats.`,
          es: `Alto riesgo de arrastrar en ${formatHeight(fitProfile.heightCm, fitProfile.unit)}. Acorta ~${Math.max(6, Math.abs(relativeDropCm))} cm.`,
          zh: `在你（${fitProfile.heightCm}cm）身上距地面仅约 ${Math.max(0, floorClearanceCm)}cm，极易拖地；建议改短约 ${Math.max(6, Math.abs(relativeDropCm))}cm 或改选短一档衣长。`,
        })
      : overwhelmsFrame
        ? pick(locale, {
            en: `Hits ~${relativeDropCm} cm lower on you than on the ${modelHeightCm} cm product model (${describeZone(buyerRatio)} vs ${describeZone(modelRatio)}).`,
            es: `Cae ~${relativeDropCm} cm más abajo que en la modelo de ${modelHeightCm} cm (${describeZone(buyerRatio)}).`,
            zh: `实穿落点比 ${modelHeightCm}cm 官图模特低约 ${relativeDropCm}cm（从${describeZone(modelRatio)}下移至${describeZone(buyerRatio)}）。`,
          })
        : tooShortForTall
          ? pick(locale, {
              en: `Sits ~${Math.abs(relativeDropCm)} cm higher than photographed — pair with high-rise bottoms${hasStretch ? '' : ' or size up for extra length'}.`,
              es: `Queda ~${Math.abs(relativeDropCm)} cm más corto que en la foto: combínalo con tiro alto.`,
              zh: `比模特图短约 ${Math.abs(relativeDropCm)}cm，建议搭配高腰下装${hasStretch ? '' : '或选大一码争取衣长'}。`,
            })
          : pick(locale, {
              en: `Clean proportion match on ${formatHeight(fitProfile.heightCm, fitProfile.unit)} — lands at ${describeZone(buyerRatio)} with ${Math.max(0, floorClearanceCm)} cm floor clearance.`,
              es: `Proporción equilibrada en ${formatHeight(fitProfile.heightCm, fitProfile.unit)}: cae en ${describeZone(buyerRatio)}.`,
              zh: `比例协调：穿在你（${fitProfile.heightCm}cm）身上落在${describeZone(buyerRatio)}，距地面约 ${Math.max(0, floorClearanceCm)}cm。`,
            });

    return {
      buyerZone: describeZone(buyerRatio),
      modelZone: describeZone(modelRatio),
      relativeDropCm,
      floorClearanceCm,
      riskLevel,
      verdict,
    };
  }, [fitProfile.heightCm, fitProfile.unit, garmentLenCm, modelHeightCm, hasStretch, locale]);

  const toneClass =
    calc.riskLevel === 'low'
      ? 'text-[#2E5A44] bg-[#2E5A44]/[0.06]'
      : calc.riskLevel === 'moderate'
        ? 'text-[#8C5A1B] bg-[#8C5A1B]/[0.07]'
        : 'text-[#B83324] bg-[#B83324]/[0.06]';

  return (
    <div className="space-y-5 animate-page-enter">
      <div className="space-y-1">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#858076]">
          {pick(locale, { en: 'ANY STORE PROPORTION CHECK', es: 'MEDIDOR UNIVERSAL', zh: '全网任意店铺衣长实测' })}
        </p>
        <p className="text-xs text-[#5C5850] leading-relaxed">
          {pick(locale, {
            en: 'Browsing Zara, COS, Totême, SSENSE, or a boutique? Dial in the listed garment length to see where it really falls on your frame.',
            es: '¿Comprando en Zara, COS, Totême o cualquier tienda? Introduce el largo de la prenda para ver exactamente dónde caerá en tu altura.',
            zh: '正在逛 Zara、COS、Totême 或任意独立站？调一下详情页衣长，立刻算出穿在你真实身高上的落点。',
          })}
        </p>
      </div>

      {/* Soft Pill Category Presets */}
      <div className="grid grid-cols-4 gap-1.5">
        {(Object.keys(PRESETS) as StoreGarmentPreset[]).map((key) => {
          const item = PRESETS[key];
          const active = preset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setPreset(key);
                setGarmentLenCm(item.defaultLenCm);
              }}
              className={`py-2 px-2 rounded-full text-xs transition-all cursor-pointer truncate ${
                active
                  ? 'bg-[#141312] text-white font-medium'
                  : 'bg-[#F6F4EF] text-[#5C5850] hover:bg-[#EDEAE2] hover:text-[#141312]'
              }`}
            >
              {pick(locale, { en: item.labelEn, es: item.labelEs, zh: item.labelZh })}
            </button>
          );
        })}
      </div>

      {/* Bespoke Hardware Sliders */}
      <div className="space-y-4 py-1">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6E6960]">
              {pick(locale, { en: 'Listed Garment Length', es: 'Largo de la Prenda', zh: '商品标注衣长' })}
            </span>
            <span className="font-mono-tech font-medium text-[#141312] px-2.5 py-0.5 rounded-full bg-[#F6F4EF]">
              {garmentLenCm} cm · {(garmentLenCm / 2.54).toFixed(1)}&quot;
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={148}
            value={garmentLenCm}
            onChange={(e) => setGarmentLenCm(Number(e.target.value))}
            className="atelier-slider"
            aria-label="Listed garment length in cm"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6E6960]">
              {pick(locale, { en: 'Store Model Height', es: 'Altura de la Modelo', zh: '官图模特身高' })}
            </span>
            <span className="font-mono-tech font-medium text-[#141312] px-2.5 py-0.5 rounded-full bg-[#F6F4EF]">
              {modelHeightCm} cm · {cmToFeetInches(modelHeightCm)}
            </span>
          </div>
          <input
            type="range"
            min={165}
            max={190}
            value={modelHeightCm}
            onChange={(e) => setModelHeightCm(Number(e.target.value))}
            className="atelier-slider"
            aria-label="Store model height in cm"
          />
        </div>
      </div>

      {/* Soft Tonal Verdict Surface */}
      <div className={`p-4 rounded-2xl space-y-2 ${toneClass}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            {calc.riskLevel === 'low' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{calc.buyerZone}</span>
          </div>
          <span className="font-mono-tech text-[10.5px]">
            {calc.relativeDropCm >= 0 ? `+${calc.relativeDropCm}` : calc.relativeDropCm} cm vs model
          </span>
        </div>
        <p className="text-xs text-[#141312] leading-relaxed">{calc.verdict}</p>
      </div>

      <div className="flex items-center justify-between text-xs text-[#6E6960] pt-1">
        <span className="inline-flex items-center gap-1.5">
          <Ruler className="w-3.5 h-3.5 text-[#858076]" />
          <span>
            {pick(locale, {
              en: `Your frame: ${formatHeight(fitProfile.heightCm, fitProfile.unit)} · Model: ${calc.modelZone}`,
              es: `Tu altura: ${formatHeight(fitProfile.heightCm, fitProfile.unit)} · Modelo: ${calc.modelZone}`,
              zh: `你的身高 ${formatHeight(fitProfile.heightCm, fitProfile.unit)} · 官图：${calc.modelZone}`,
            })}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setHasStretch((v) => !v)}
          className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
            hasStretch
              ? 'bg-[#141312] text-white'
              : 'bg-[#F6F4EF] text-[#5C5850] hover:bg-[#EDEAE2]'
          }`}
        >
          {hasStretch
            ? pick(locale, { en: 'Stretch Fabric', es: 'Con Elasticidad', zh: '含弹力面料' })
            : pick(locale, { en: 'Non-Stretch', es: 'Sin Elasticidad', zh: '无弹力面料' })}
        </button>
      </div>
    </div>
  );
};
