import { pick } from '../data/i18n';
import { ColorSwatch, GarmentDNA, Locale } from '../types/fashion';

const DEFAULT_ATELIER_TRIAD: ReadonlyArray<ColorSwatch> = [
  { name: '燕麦石色', nameEn: 'Atelier Stone', hex: '#D8CEBE', role: 'primary' },
  { name: '雾白画纸', nameEn: 'Gallery Alabaster', hex: '#EAE5DC', role: 'secondary' },
  { name: '碳黑描边', nameEn: 'Carbon Ink', hex: '#1E1E20', role: 'accent' },
];

/**
 * Invariant I-37: Guarantees every GarmentDNA palette is a dense (hole-free, non-null)
 * array of >= 3 valid `#RRGGBB` swatches `[primary, secondary, accent]`, eliminating
 * sparse-array null crashes after 1-swatch import + accent refinement + JSON serialization.
 */
export function ensureDensePaletteTriad(
  rawPalette: ReadonlyArray<Partial<ColorSwatch> | null | undefined> | null | undefined,
  fallbackTriad: ReadonlyArray<ColorSwatch> = DEFAULT_ATELIER_TRIAD,
): ColorSwatch[] {
  const roles: Array<'primary' | 'secondary' | 'accent'> = ['primary', 'secondary', 'accent'];
  const dense: ColorSwatch[] = [];
  if (Array.isArray(rawPalette)) {
    for (let i = 0; i < rawPalette.length; i++) {
      const sw = rawPalette[i];
      if (
        sw &&
        typeof sw === 'object' &&
        typeof sw.hex === 'string' &&
        /^#[0-9A-Fa-f]{6}$/.test(sw.hex)
      ) {
        const idx = dense.length;
        dense.push({
          name:
            typeof sw.name === 'string' && sw.name.trim()
              ? sw.name.trim().slice(0, 64)
              : `定制色卡 ${idx + 1}`,
          nameEn:
            typeof sw.nameEn === 'string' && sw.nameEn.trim()
              ? sw.nameEn.trim().slice(0, 64)
              : `Atelier Swatch ${idx + 1}`,
          hex: sw.hex.toUpperCase(),
          role:
            sw.role === 'primary' || sw.role === 'secondary' || sw.role === 'accent'
              ? sw.role
              : (roles[idx] ?? 'accent'),
        });
      }
    }
  }
  while (dense.length < 3) {
    const idx = dense.length;
    const fb = fallbackTriad[idx] ?? DEFAULT_ATELIER_TRIAD[idx] ?? DEFAULT_ATELIER_TRIAD[0];
    dense.push({
      name: fb.name,
      nameEn: fb.nameEn,
      hex: fb.hex.toUpperCase(),
      role: roles[idx] ?? 'accent',
    });
  }
  return dense.slice(0, 6);
}

export interface GarmentDiffEntry {
  field: string;
  fieldLabel: string;
  before: string;
  after: string;
  kind: 'changed' | 'added' | 'removed';
}

export function computeGarmentDiff(
  baseDna: GarmentDNA,
  nextDna: GarmentDNA,
  locale: Locale,
): GarmentDiffEntry[] {
  const diffs: GarmentDiffEntry[] = [];

  const scalarChecks: Array<{
    field: keyof GarmentDNA;
    label: string;
    before: string;
    after: string;
  }> = [
    {
      field: 'category',
      label: pick(locale, { en: 'Category', es: 'Categoría', zh: '品类' }),
      before: baseDna.category,
      after: nextDna.category,
    },
    {
      field: 'silhouette',
      label: pick(locale, { en: 'Silhouette', es: 'Silueta', zh: '廓形' }),
      before: baseDna.silhouette,
      after: nextDna.silhouette,
    },
    {
      field: 'collar',
      label: pick(locale, { en: 'Collar', es: 'Cuello', zh: '领型' }),
      before: baseDna.collar,
      after: nextDna.collar,
    },
    {
      field: 'length',
      label: pick(locale, { en: 'Length', es: 'Largo', zh: '衣长' }),
      before: baseDna.length,
      after: nextDna.length,
    },
    {
      field: 'primaryTexture',
      label: pick(locale, { en: 'Primary Fabric', es: 'Tejido', zh: '主面料' }),
      before: `${baseDna.fabrics[0]?.nameEn || baseDna.primaryTexture} (${baseDna.fabrics[0]?.weightGsm ?? 220}gsm)`,
      after: `${nextDna.fabrics[0]?.nameEn || nextDna.primaryTexture} (${nextDna.fabrics[0]?.weightGsm ?? 220}gsm)`,
    },
  ];

  for (const row of scalarChecks) {
    if (row.before !== row.after) {
      diffs.push({
        field: String(row.field),
        fieldLabel: row.label,
        before: row.before,
        after: row.after,
        kind: 'changed',
      });
    }
  }

  const baseHex = baseDna.palette[0]?.hex || '';
  const nextHex = nextDna.palette[0]?.hex || '';
  if (baseHex.toLowerCase() !== nextHex.toLowerCase()) {
    diffs.push({
      field: 'palette',
      fieldLabel: pick(locale, { en: 'Primary Dye', es: 'Tono Principal', zh: '主色卡' }),
      before: `${baseDna.palette[0]?.nameEn || ''} ${baseHex}`.trim(),
      after: `${nextDna.palette[0]?.nameEn || ''} ${nextHex}`.trim(),
      kind: 'changed',
    });
  }

  const addedDetails = nextDna.details.filter((d) => !baseDna.details.includes(d));
  for (const d of addedDetails) {
    diffs.push({
      field: `detail:${d}`,
      fieldLabel: pick(locale, { en: 'Craft Detail', es: 'Detalle', zh: '新增工艺' }),
      before: '—',
      after: d,
      kind: 'added',
    });
  }

  const removedDetails = baseDna.details.filter((d) => !nextDna.details.includes(d));
  for (const d of removedDetails) {
    diffs.push({
      field: `detail:${d}`,
      fieldLabel: pick(locale, { en: 'Craft Detail', es: 'Detalle', zh: '移除工艺' }),
      before: d,
      after: '—',
      kind: 'removed',
    });
  }

  return diffs;
}
