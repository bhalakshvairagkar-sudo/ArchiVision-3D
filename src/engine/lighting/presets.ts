import type { LightingPreset } from '@/engine/schema/types';

export interface LightingEnvironmentConfig {
  id: LightingPreset;
  label: string;
  skyColor: string;
  skyZenithColor: string;
  skyHorizonColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  envIntensity: number;
  indoorLightMultiplier: number;
  exposure: number;
}

export const LIGHTING_PRESETS: Record<LightingPreset, LightingEnvironmentConfig> = {
  twilight: {
    id: 'twilight',
    label: 'Dusk',
    skyColor: '#c8d9eb',
    skyZenithColor: '#8baac9',
    skyHorizonColor: '#e7eef4',
    fogColor: '#cedbe8',
    fogNear: 42,
    fogFar: 115,
    sunPosition: [-16, 18, 22],
    sunColor: '#e9effa',
    sunIntensity: 1.45,
    ambientIntensity: 0.28,
    hemiSkyColor: '#b7d0ea',
    hemiGroundColor: '#3f443b',
    hemiIntensity: 0.65,
    envIntensity: 0.85,
    indoorLightMultiplier: 1.55,
    exposure: 1.08,
  },
  day: {
    id: 'day',
    label: 'Day',
    skyColor: '#c5dcf2',
    skyZenithColor: '#6aa4db',
    skyHorizonColor: '#e5eff8',
    fogColor: '#d7e6f4',
    fogNear: 44,
    fogFar: 118,
    sunPosition: [18, 28, 18],
    sunColor: '#fff6e6',
    sunIntensity: 2.35,
    ambientIntensity: 0.35,
    hemiSkyColor: '#d4e9ff',
    hemiGroundColor: '#5c5b4f',
    hemiIntensity: 0.72,
    envIntensity: 0.9,
    indoorLightMultiplier: 0.65,
    exposure: 1.05,
  },
  evening: {
    id: 'evening',
    label: 'Evening',
    skyColor: '#cf9375',
    skyZenithColor: '#5b7296',
    skyHorizonColor: '#f2b78e',
    fogColor: '#cfa086',
    fogNear: 36,
    fogFar: 100,
    sunPosition: [-22, 9, 14],
    sunColor: '#ffaa66',
    sunIntensity: 1.85,
    ambientIntensity: 0.24,
    hemiSkyColor: '#e0ad93',
    hemiGroundColor: '#3b373a',
    hemiIntensity: 0.55,
    envIntensity: 0.75,
    indoorLightMultiplier: 1.45,
    exposure: 1.04,
  },
  night: {
    id: 'night',
    label: 'Night',
    skyColor: '#0e1628',
    skyZenithColor: '#09101f',
    skyHorizonColor: '#1b2b47',
    fogColor: '#0f172a',
    fogNear: 32,
    fogFar: 90,
    sunPosition: [-12, 22, -16],
    sunColor: '#7ca2d6',
    sunIntensity: 0.45,
    ambientIntensity: 0.14,
    hemiSkyColor: '#25395c',
    hemiGroundColor: '#14171d',
    hemiIntensity: 0.32,
    envIntensity: 0.38,
    indoorLightMultiplier: 1.9,
    exposure: 1.12,
  },
};
