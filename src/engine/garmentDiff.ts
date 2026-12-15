import { pick } from '../data/i18n';
import { GarmentDNA, Locale } from '../types/fashion';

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
