import type { CloudLayerConfig } from './types';

/**
 * CELESTIAL DAYLIGHT — VISUAL & TIMING CONFIGURATION
 *
 * All parameters derive from Phase 1 Technical Specification (PHASE_1_DESIGN.md)
 * and verified Phase 2 Assets (ASSET_MANIFEST.md).
 * Colors harmonize strictly with the Light Theme design tokens (--brand-primary: #F59E0B).
 */

export const CELESTIAL_ASSETS = {
  CIRRUS_HIGH: '/assets/celestial/clouds/cirrus-high.webp',
  CUMULUS_MID: '/assets/celestial/clouds/cumulus-mid.webp',
  STRATUS_LOW: '/assets/celestial/clouds/stratus-low.webp',
  SUN_CORONA: '/assets/celestial/sun/sun-corona.svg',
  VOLUMETRIC_RAYS: '/assets/celestial/sun/volumetric-rays.svg',
} as const;

export const CELESTIAL_COLORS = {
  // Base atmosphere fallback (prevents unpainted frame flashes during transitions)
  SKY_FALLBACK: '#C8E8FC',

  // 8-stop Rayleigh Scattering linear gradient (Zenith to Horizon)
  SKY_ZENITH: '#84C2F5',      // 0%
  SKY_ZENITH_LOWER: '#98CEF8',// 14%
  SKY_UPPER_MID: '#A6D7FA',   // 26%
  SKY_MID_TRANSITION: '#B9E0FB', // 42%
  SKY_MID: '#C8E8FC',         // 58%
  SKY_LOWER_MID: '#D7EEFD',   // 74%
  SKY_LOWER_WASH: '#E5F4FD',  // 86%
  SKY_HORIZON: '#F4FAFF',     // 100%

  // Sun Radiance (Harmonized with ThemeSelector #F59E0B / #EA580C)
  SUN_CORE: '#FFFFFF',
  SUN_CORE_EDGE: '#FFFDF0',
  SUN_CORONA_INNER: '#FFE8A3',
  SUN_CORONA_WARM: '#FFE394',
  SUN_GLOW_AMBER: '#F59E0B',
  SUN_GLOW_ORANGE: '#EA580C',

  // Cloud Tones
  CLOUD_HIGHLIGHT: '#FFFFFF',
  CLOUD_BODY: '#F0F8FF',
  CLOUD_SHADOW: '#D9E8F5',
} as const;

export const CELESTIAL_CLOUD_LAYERS: CloudLayerConfig[] = [
  {
    id: 'cirrus',
    name: 'Layer 1: High Cirrus',
    asset: CELESTIAL_ASSETS.CIRRUS_HIGH,
    duration: 78, // 78s perceptible serene loop
    delay: 0,
    opacity: 0.72,
    topPercent: 5,
    heightPercent: 45,
    zIndex: 3,
  },
  {
    id: 'cumulus',
    name: 'Layer 2: Mid Cumulus',
    asset: CELESTIAL_ASSETS.CUMULUS_MID,
    duration: 54, // 54s mid-altitude drift
    delay: -18, // Staggered phase offset
    opacity: 0.88,
    topPercent: 20,
    heightPercent: 68,
    zIndex: 4,
  },
  {
    id: 'stratus',
    name: 'Layer 3: Low Stratus Horizon Haze',
    asset: CELESTIAL_ASSETS.STRATUS_LOW,
    duration: 66, // 66s low-altitude horizon drift
    delay: -34, // Staggered phase offset
    opacity: 0.70,
    topPercent: 58,
    heightPercent: 42,
    zIndex: 5,
  },
];

export interface FluffyCloudConfig {
  id: string
  variant: 'wide' | 'puff' | 'wisp'
  topPercent: number
  restLeftVw: number
  widthPx: number
  opacity: number
  driftDuration: number
  driftDelay: number
  bobDuration: number
  bobDelay: number
  bobDistancePx: number
  zIndex: number
}

/**
 * Distinct, sunlit billowing cumulus clouds drifting across 3 parallax depth planes.
 * Negative driftDelay pre-populates the sky immediately on first paint.
 */
export const CELESTIAL_FLUFFY_CLOUDS: FluffyCloudConfig[] = [
  {
    id: 'fluffy-far-1',
    variant: 'wisp',
    topPercent: 8,
    restLeftVw: 12,
    widthPx: 210,
    opacity: 0.62,
    driftDuration: 58,
    driftDelay: -14,
    bobDuration: 11,
    bobDelay: -2,
    bobDistancePx: 5,
    zIndex: 4,
  },
  {
    id: 'fluffy-far-2',
    variant: 'puff',
    topPercent: 16,
    restLeftVw: 66,
    widthPx: 175,
    opacity: 0.56,
    driftDuration: 64,
    driftDelay: -42,
    bobDuration: 12,
    bobDelay: -6,
    bobDistancePx: 6,
    zIndex: 4,
  },
  {
    id: 'fluffy-mid-1',
    variant: 'wide',
    topPercent: 22,
    restLeftVw: 18,
    widthPx: 300,
    opacity: 0.84,
    driftDuration: 42,
    driftDelay: -8,
    bobDuration: 9,
    bobDelay: -1,
    bobDistancePx: 8,
    zIndex: 6,
  },
  {
    id: 'fluffy-mid-2',
    variant: 'puff',
    topPercent: 38,
    restLeftVw: 70,
    widthPx: 240,
    opacity: 0.72,
    driftDuration: 48,
    driftDelay: -28,
    bobDuration: 10,
    bobDelay: -4,
    bobDistancePx: 7,
    zIndex: 6,
  },
  {
    id: 'fluffy-near-1',
    variant: 'wide',
    topPercent: 68,
    restLeftVw: 8,
    widthPx: 330,
    opacity: 0.78,
    driftDuration: 36,
    driftDelay: -20,
    bobDuration: 8,
    bobDelay: -3,
    bobDistancePx: 9,
    zIndex: 7,
  },
  {
    id: 'fluffy-near-2',
    variant: 'wisp',
    topPercent: 80,
    restLeftVw: 62,
    widthPx: 255,
    opacity: 0.68,
    driftDuration: 44,
    driftDelay: -5,
    bobDuration: 9.5,
    bobDelay: -5,
    bobDistancePx: 6,
    zIndex: 7,
  },
];

export interface SidebarCloudConfig {
  id: string;
  name: string;
  asset: string;
  duration: number; // in seconds
  delay: number; // in seconds
  opacity: number;
  topPercent: number;
  heightPercent: number;
  zIndex: number;
}

export const CELESTIAL_SIDEBAR_CLOUDS: SidebarCloudConfig[] = [
  {
    id: 'sidebar-cirrus',
    name: 'High Cirrus',
    asset: CELESTIAL_ASSETS.CIRRUS_HIGH,
    duration: 140, // 140s slow loop
    delay: 0,
    opacity: 0.22,
    topPercent: 8,
    heightPercent: 24,
    zIndex: 2,
  },
  {
    id: 'sidebar-stratus',
    name: 'Soft Stratus',
    asset: CELESTIAL_ASSETS.STRATUS_LOW,
    duration: 180, // 180s ultra slow loop
    delay: -45, // Staggered phase offset
    opacity: 0.28,
    topPercent: 60,
    heightPercent: 35,
    zIndex: 3,
  },
];

export const CELESTIAL_TIMINGS = {
  SUN_BREATHE_DURATION: 14, // 14s warm breathing cycle
  CIRRUS_DURATION: 78,
  CUMULUS_DURATION: 54,
  STRATUS_DURATION: 66,
} as const;

