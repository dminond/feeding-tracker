import { Platform, useColorScheme } from 'react-native';

// Same palette as the PWA.
const light = {
  bg: '#fff4ef',
  card: '#ffffff',
  text: '#4a3a42',
  muted: '#9a8790',
  track: '#f6e4e0',
  left: '#f4a7b9',
  right: '#a7c7f4',
  /** Bottle feeds: a warm, milky yellow that sits between the two sides. */
  bottle: '#f2c879',
  /** Text on the bottle yellow (white fails contrast on it). */
  onBottle: '#4a3410',
  /** Selected segment in a segmented control: lifts off the track. */
  raised: '#ffffff',
  // Chart marks: deeper steps of the same hues, validated (dataviz validate_palette.js)
  // against the card surface for lightness, chroma, CVD separation and 3:1 contrast.
  chartLeft: '#d6577b',
  chartRight: '#2f7bd8',
  chartBottle: '#b57a0a',
  shadow: 'rgba(180, 120, 130, 0.18)',
  backdrop: 'rgba(40, 20, 30, 0.25)',
};

const dark: typeof light = {
  bg: '#1d1720',
  card: '#2a2230',
  text: '#f3e9ee',
  muted: '#a593a0',
  track: '#3a2f40',
  left: '#c9718a',
  right: '#6f93c9',
  bottle: '#c99a4b',
  onBottle: '#241a0a',
  raised: '#54485e',
  chartLeft: '#e0718f',
  chartRight: '#5a9be8',
  chartBottle: '#c99231',
  shadow: 'rgba(0, 0, 0, 0.35)',
  backdrop: 'rgba(0, 0, 0, 0.45)',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** SF Pro Rounded on iOS; system default elsewhere. */
export const roundedFont = Platform.select({ ios: 'ui-rounded', default: undefined });
