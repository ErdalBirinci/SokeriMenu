type MassUnit = 'g' | 'kg' | 'oz' | 'lb';
type VolumeUnit = 'ml' | 'dl' | 'cup' | 'tbsp' | 'tsp';
type Unit = MassUnit | VolumeUnit;

const MASS_GRAMS: Record<MassUnit, number> = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 };
/** Volume in millilitres. */
const VOLUME_ML: Record<VolumeUnit, number> = { ml: 1, dl: 100, cup: 236.5882365, tbsp: 14.7867648, tsp: 4.92892159 };

function isVolumeUnit(unit: Unit): unit is VolumeUnit {
  return unit in VOLUME_ML;
}

/**
 * Convert a mass value to grams.
 * Volume is only converted with a stated density (g/ml). The default density of 1
 * is a water-like approximation and must be labelled as an assumption in the UI.
 */
export function massToGrams(value: number, unit: MassUnit): number {
  return value * MASS_GRAMS[unit];
}

export function volumeToGrams(value: number, unit: VolumeUnit, densityGPerMl = 1): number {
  return value * VOLUME_ML[unit] * densityGPerMl;
}

export function toGrams(value: number, unit: Unit, densityGPerMl = 1): number {
  if (!Number.isFinite(value)) return 0;
  return isVolumeUnit(unit) ? volumeToGrams(value, unit, densityGPerMl) : massToGrams(value, unit);
}

export function gramsToUnit(grams: number, unit: Unit, densityGPerMl = 1): number {
  if (isVolumeUnit(unit)) return grams / densityGPerMl / VOLUME_ML[unit];
  return grams / MASS_GRAMS[unit];
}

/** Parse a user-entered decimal in either comma or dot form. */
export function parseNumber(input: string): number | null {
  const cleaned = input.trim().replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function formatWeight(grams: number | null, units: 'metric' | 'imperial', locale = 'en'): string {
  if (grams === null || !Number.isFinite(grams)) return 'Unavailable';
  if (units === 'imperial') {
    const ounces = grams / MASS_GRAMS.oz;
    return `${ounces.toLocaleString(locale, { maximumFractionDigits: 1 })} oz`;
  }
  if (grams >= 1000) {
    return `${(grams / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} kg`;
  }
  return `${Math.round(grams).toLocaleString(locale)} g`;
}

