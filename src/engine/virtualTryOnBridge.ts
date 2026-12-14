import { pick } from '../data/i18n';
import { getLocalizedTitle } from '../data/lookLocalization';
import {
  BYOKConfig,
  FashionDesign,
  GarmentLength,
  Locale,
  SilhouetteFit,
} from '../types/fashion';

export type VtonProviderMode = 'on-device-2d' | 'gemini-byok' | 'openai-byok' | 'fal-vton' | 'prompt-pack';

export interface TryOnOverlayGeometry {
  topPct: number;
  widthPct: number;
  heightPct: number;
  hemClearanceCm: number;
  drapeNote: string;
}

const STORAGE_KEY_FAL_VTON = 'fashion_talk_vton_endpoint_v1';

export interface CustomVtonEndpointConfig {
  endpointUrl: string;
  apiKey: string;
  modelId: string;
}

export function loadCustomVtonConfig(): CustomVtonEndpointConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FAL_VTON);
    if (!raw) {
      return {
        endpointUrl: 'https://fal.run/fal-ai/leffa/virtual-tryon',
        apiKey: '',
        modelId: 'leffa-vton',
      };
    }
    const parsed = JSON.parse(raw) as Partial<CustomVtonEndpointConfig>;
    return {
      endpointUrl: parsed.endpointUrl || 'https://fal.run/fal-ai/leffa/virtual-tryon',
      apiKey: parsed.apiKey || '',
      modelId: parsed.modelId || 'leffa-vton',
    };
  } catch {
    return {
      endpointUrl: 'https://fal.run/fal-ai/leffa/virtual-tryon',
      apiKey: '',
      modelId: 'leffa-vton',
    };
  }
}

export function saveCustomVtonConfig(cfg: CustomVtonEndpointConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_FAL_VTON, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Pure deterministic 2D proportion & silhouette overlay calculator ($0 API cost).
 * Anchors shoulder line at ~19% of full-height portrait frame and scales garment length
 * accurately against the wearer's real height in cm (148cm..198cm).
 */
export function computeTryOnOverlayGeometry(
  length: GarmentLength,
  silhouette: SilhouetteFit,
  userHeightCm: number,
  locale: Locale = 'en',
): TryOnOverlayGeometry {
  const safeHeight = Math.min(202, Math.max(145, userHeightCm));
  const garmentCmMap: Record<GarmentLength, number> = {
    cropped: 53,
    hip: 70,
    midi: 109,
    maxi: 132,
  };
  const widthMap: Record<SilhouetteFit, number> = {
    tailored: 48,
    cropped: 51,
    draped: 55,
    architectural: 58,
    oversized: 62,
  };

  const garmentCm = garmentCmMap[length] ?? 76;
  const shoulderToFloorCm = safeHeight * 0.81;
  const bodySpanPct = 73; // 19% shoulder -> 92% floor inside a full-length mirror frame
  const ratio = Math.min(1.03, garmentCm / shoulderToFloorCm);
  const heightPct = Number(Math.min(76, Math.max(23, bodySpanPct * ratio)).toFixed(1));
  const widthPct = widthMap[silhouette] ?? 54;
  const hemClearanceCm = Math.max(0, Math.round(shoulderToFloorCm - garmentCm));

  const drapeNote = pick(locale, {
    en: `Calibrated for ${safeHeight}cm: ${garmentCm}cm garment spans ${Math.round(ratio * 100)}% of shoulder-to-floor axis (~${hemClearanceCm}cm floor clearance).`,
    es: `Calibrado para ${safeHeight}cm: prenda de ${garmentCm}cm cubre ${Math.round(ratio * 100)}% del eje hombro-suelo (~${hemClearanceCm}cm libres).`,
    zh: `按 ${safeHeight}cm 真人比例定标：衣长约 ${garmentCm}cm，占肩至地面轴线 ${Math.round(ratio * 100)}%（离地约 ${hemClearanceCm}cm）。`,
  });

  return {
    topPct: 19,
    widthPct,
    heightPct,
    hemClearanceCm,
    drapeNote,
  };
}

export function buildVirtualTryOnPromptPack(
  design: FashionDesign,
  userHeightCm: number,
  locale: Locale,
): string {
  const title = getLocalizedTitle(design, locale);
  const primary = design.dna.palette[0];
  const fab = design.dna.fabrics[0];
  const geom = computeTryOnOverlayGeometry(
    design.dna.length,
    design.dna.silhouette,
    userHeightCm,
    'en',
  );

  return [
    `Photorealistic editorial fashion virtual try-on on a ${userHeightCm}cm wearer:`,
    `Garment: "${title}" (${design.dna.silhouette} ${design.dna.category}, ${design.dna.collar} collar, ${design.dna.sleeves} sleeves, ${design.dna.length} length).`,
    `Color & Fabric: ${primary?.nameEn ?? 'Signature tone'} (${primary?.hex ?? '#1F3A3D'}), ${fab?.nameEn ?? design.dna.primaryTexture} (${fab?.weightGsm ?? 220} gsm).`,
    `Proportion Constraint: Maintain exact ${userHeightCm}cm body-to-hem ratio (${geom.hemClearanceCm}cm floor clearance). Preserve wearer face, pose, and neutral museum lighting.`,
    `Construction Details: ${design.dna.details.join(', ') || 'clean minimal seams'}.`,
  ].join('\n');
}

function parseDataUrlParts(dataUrl: string): { mimeType: string; base64: string } | null {
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

/**
 * Direct Browser-to-Provider BYOK Virtual Try-On Execution ($0 Platform Token Burn):
 * - Gemini Multimodal (`gemini-2.5-flash-image`): Sends user mirror photo + garment spec directly to Google API
 * - Custom VTON Endpoint (`fal.ai` Leffa / IDM-VTON / Kling compatible JSON endpoint)
 */
export async function runByokVirtualTryOn(params: {
  mode: 'gemini-byok' | 'fal-vton';
  design: FashionDesign;
  userPhotoDataUrl?: string | null;
  userHeightCm: number;
  byokConfig: BYOKConfig;
  customVton?: CustomVtonEndpointConfig;
  locale: Locale;
}): Promise<string> {
  const prompt = buildVirtualTryOnPromptPack(params.design, params.userHeightCm, params.locale);

  if (params.mode === 'gemini-byok') {
    const apiKey = params.byokConfig.apiKey.trim();
    if (!apiKey) {
      throw new Error('Add your Gemini API key in Connect AI first ($0 platform markup).');
    }
    const model = params.byokConfig.imageModel.trim() || 'gemini-2.5-flash-image';
    const parts: Array<Record<string, unknown>> = [];

    if (params.userPhotoDataUrl) {
      const parsed = parseDataUrlParts(params.userPhotoDataUrl);
      if (parsed) {
        parts.push({
          inlineData: {
            mimeType: parsed.mimeType,
            data: parsed.base64,
          },
        });
      }
    }
    if (params.design.customImageUrl?.startsWith('data:')) {
      const garmentParsed = parseDataUrlParts(params.design.customImageUrl);
      if (garmentParsed) {
        parts.push({
          inlineData: {
            mimeType: garmentParsed.mimeType,
            data: garmentParsed.base64,
          },
        });
      }
    }
    parts.push({ text: prompt });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
        }),
      },
    );

    if (!res.ok) {
      throw new Error(`Gemini Image API returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
        };
      }>;
    };
    for (const p of data.candidates?.[0]?.content?.parts ?? []) {
      if (p.inlineData?.data) {
        return `data:${p.inlineData.mimeType || 'image/png'};base64,${p.inlineData.data}`;
      }
    }
    throw new Error('Model did not return an image frame. Check that gemini-2.5-flash-image is enabled on your key.');
  }

  // fal.ai / Replicate / Custom VTON Endpoint (Leffa / IDM-VTON / Kling Kolors)
  const vton = params.customVton;
  if (!vton?.endpointUrl || !vton.apiKey.trim()) {
    throw new Error('Enter your fal.ai or custom VTON API key to run cloud diffusion try-on.');
  }
  if (!params.userPhotoDataUrl) {
    throw new Error('Upload a full-length mirror photo first so the VTON model can drape the garment.');
  }

  const garmentUrl = params.design.customImageUrl?.startsWith('http')
    ? params.design.customImageUrl
    : `${window.location.origin}${params.design.customImageUrl || '/looks/look-01-rain-trench.jpg'}`;

  const res = await fetch(vton.endpointUrl.trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Key ${vton.apiKey.trim()}`,
    },
    body: JSON.stringify({
      human_image_url: params.userPhotoDataUrl,
      garment_image_url: garmentUrl,
      description: prompt,
    }),
  });

  if (!res.ok) {
    throw new Error(`VTON endpoint returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    image?: { url?: string };
    images?: Array<{ url?: string }>;
    output_url?: string;
  };
  const outUrl = json.image?.url || json.images?.[0]?.url || json.output_url;
  if (!outUrl) {
    throw new Error('VTON response did not contain an output image URL.');
  }
  return outUrl;
}
