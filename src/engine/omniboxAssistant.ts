import { FashionDesign, Locale, UserFitProfile } from '../types/fashion';
import { BestieDuelResult, evaluateBestieDuel } from './duelEngine';
import { computeSilhouettePassport, SilhouettePassport } from './fitPassportEngine';
import { classifyOmniboxInput, OmniboxIntent } from './omniboxEngine';
import {
  evaluateMultiSizeStoreTable,
  evaluateStoreGarmentVerdict,
  MultiSizeVerdictSummary,
  StoreFitVerdictResult,
} from './storeFitVerdictEngine';

export interface OmniboxLiveEvaluation {
  intent: OmniboxIntent;
  multiSizeSummary: MultiSizeVerdictSummary | null;
  storeVerdict: StoreFitVerdictResult | null;
  heightPassport: SilhouettePassport | null;
  bestieDuel: BestieDuelResult | null;
}

/**
 * Lazy-loaded Universal Omnibox Live Evaluator:
 * Pre-warmed on Omnibox focus / pointer-enter / post-LCP idle so Explore first paint ships
 * zero calculator weight while delivering <0.3ms inline verdicts on every keystroke or paste.
 */
export function evaluateOmniboxLiveState(
  rawQuery: string,
  fitProfile: UserFitProfile,
  feedLooks: FashionDesign[],
  locale: Locale,
): OmniboxLiveEvaluation {
  const intent = classifyOmniboxInput(rawQuery, fitProfile);

  if (intent.kind === 'store-size-chart') {
    const multiSizeSummary = intent.multiSizeRows
      ? evaluateMultiSizeStoreTable(
          intent.rawChartText,
          {
            heightCm: intent.spec.viewerHeightCm,
            build: intent.spec.viewerBuild,
            unit: fitProfile.unit,
            bustCm: intent.spec.viewerBustCm,
            waistCm: intent.spec.viewerWaistCm,
            hipCm: intent.spec.viewerHipCm,
            usualSize: intent.spec.usualSize,
          },
          feedLooks,
          locale,
        )
      : null;
    const storeVerdict = multiSizeSummary
      ? multiSizeSummary.winningRow.verdict
      : evaluateStoreGarmentVerdict(intent.spec, feedLooks, locale, fitProfile.unit);
    return {
      intent,
      multiSizeSummary,
      storeVerdict,
      heightPassport: null,
      bestieDuel: null,
    };
  }

  if (intent.kind === 'height-calibration') {
    const heightPassport = computeSilhouettePassport(
      {
        heightCm: intent.heightCm,
        build: intent.build ?? fitProfile.build,
        aesthetic: 'eastern',
      },
      feedLooks,
      locale,
    );
    return {
      intent,
      multiSizeSummary: null,
      storeVerdict: null,
      heightPassport,
      bestieDuel: null,
    };
  }

  if (intent.kind === 'bestie-duel') {
    const bestieDuel = evaluateBestieDuel(intent.duelSpec, feedLooks, locale, fitProfile.unit);
    return {
      intent,
      multiSizeSummary: null,
      storeVerdict: null,
      heightPassport: null,
      bestieDuel,
    };
  }

  return {
    intent,
    multiSizeSummary: null,
    storeVerdict: null,
    heightPassport: null,
    bestieDuel: null,
  };
}
