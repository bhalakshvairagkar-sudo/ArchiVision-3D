export type MeasurementUnit = 'm' | 'ft';

const METERS_PER_FOOT = 0.3048;
const SQ_METERS_PER_SQ_FOOT = METERS_PER_FOOT * METERS_PER_FOOT;

export function toMeters(value: number, unit: MeasurementUnit): number {
  return unit === 'm' ? value : value * METERS_PER_FOOT;
}

export function fromMeters(meters: number, unit: MeasurementUnit): number {
  return unit === 'm' ? meters : meters / METERS_PER_FOOT;
}

export function formatLength(meters: number, unit: MeasurementUnit, decimals = 2): string {
  if (unit === 'm') {
    return `${meters.toFixed(decimals)} m`;
  }
  const totalFeet = meters / METERS_PER_FOOT;
  const wholeFeet = Math.floor(totalFeet);
  const inches = Math.round((totalFeet - wholeFeet) * 12);
  if (inches === 12) {
    return `${wholeFeet + 1}' 0"`;
  }
  return `${wholeFeet}' ${inches}"`;
}

export function formatArea(sqMeters: number, unit: MeasurementUnit): string {
  if (unit === 'm') {
    return `${sqMeters.toFixed(1)} m²`;
  }
  const sqFeet = sqMeters / SQ_METERS_PER_SQ_FOOT;
  return `${sqFeet.toFixed(0)} sq ft`;
}
