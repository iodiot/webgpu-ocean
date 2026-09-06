// The FFT kernel is unrolled for 256 (8 radix-2 stages), so this can't be changed on its own.
export const FFT_SIZE = 256;
export const FFT_LOG2 = 8;

// Three patches of different sizes, summed. Non-integer ratios so the tiling never lines up.
export const CASCADE_SIZES = [250, 37, 7.3] as const;
export const CASCADES = CASCADE_SIZES.length;

// Wavenumber range [kMin, kMax) for each cascade, so no wave is simulated twice.
// A smaller patch takes over from 6 of its own frequency steps: below that it has too few samples.
export function cascadeBands(): Array<[number, number]> {
  return CASCADE_SIZES.map((L, i) => {
    const next = CASCADE_SIZES[i + 1];
    const kMin = i === 0 ? 0 : (12 * Math.PI) / L;
    const kMax = next === undefined ? 1e9 : (12 * Math.PI) / next;
    return [kMin, kMax];
  });
}

export type SpectrumType = 'JONSWAP' | 'Phillips';

export interface OceanParams {
  // changing any of these rebuilds the initial spectrum
  spectrum: SpectrumType;
  windSpeed: number; // m/s, 10 m above the sea
  windDirection: number; // degrees, 0 = +X
  fetch: number; // km, JONSWAP only
  waveScale: number;
  spread: number; // 0 = waves follow the wind, 1 = no preferred direction

  choppiness: number;
  foamAmount: number;
  foamDecay: number; // 1/s
  timeScale: number;
  paused: boolean;

  sunElevation: number; // degrees
  sunAzimuth: number; // degrees
  overcast: number; // 0..1
  exposure: number;
  fogDensity: number; // per km
}

export type PresetName = 'Calm' | 'Breeze' | 'Storm';

type PresetValues = Pick<OceanParams,
  'windSpeed' | 'fetch' | 'waveScale' | 'spread' | 'choppiness' | 'foamAmount' | 'foamDecay' |
  'sunElevation' | 'overcast' | 'exposure' | 'fogDensity'>;

export const PRESETS: Record<PresetName, PresetValues> = {
  Calm:   { windSpeed: 3.5, fetch: 40,  waveScale: 1.0, spread: 0.25, choppiness: 0.7, foamAmount: 0.15, foamDecay: 1.6,
            sunElevation: 28, overcast: 0, exposure: 1.0, fogDensity: 0.12 },
  Breeze: { windSpeed: 9,   fetch: 120, waveScale: 1.0, spread: 0.2,  choppiness: 1.0, foamAmount: 0.45, foamDecay: 1.0,
            sunElevation: 20, overcast: 0.05, exposure: 1.0, fogDensity: 0.18 },
  Storm:  { windSpeed: 21,  fetch: 400, waveScale: 1.0, spread: 0.12, choppiness: 1.25, foamAmount: 0.65, foamDecay: 0.6,
            sunElevation: 9,  overcast: 0.85, exposure: 0.85, fogDensity: 0.55 },
};

export function defaultParams(): OceanParams {
  return {
    spectrum: 'JONSWAP',
    windDirection: 30,
    timeScale: 1,
    paused: false,
    sunAzimuth: 200,
    ...PRESETS.Breeze,
  };
}

export const SPECTRUM_KEYS = ['spectrum', 'windSpeed', 'windDirection', 'fetch', 'waveScale', 'spread'] as const;
