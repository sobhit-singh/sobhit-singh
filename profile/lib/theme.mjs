// Light and dark color palettes matching the specification.
// Supports "red" (default) or any named/hex accent rebuilt into matching shades.

const BASE_LIGHT = {
  mode: 'light',
  bg: '#FBF3EC',
  surface: '#F6EAE1',
  border: '#EAD3CC',
  text: '#1E0B0C',
  secondary: '#7A5E5A',
};

const BASE_DARK = {
  mode: 'dark',
  bg: '#140A0B',
  surface: '#1D0F10',
  border: '#2E1A1C',
  text: '#FBF3EC',
  secondary: '#A98F8B',
};

const RED_SQUARES = {
  light: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
  dark: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
  // 7 shades for 40x40 portrait (index 0 = empty/background, 1..6 = light->dark in light mode, dark->bright in dark mode)
  portraitLight: ['#F1E2DD', '#F9D8D3', '#F5B5AC', '#EE867C', '#E1141A', '#AF0D12', '#6E070A'],
  portraitDark: ['#24100F', '#3F0B0E', '#670E13', '#9A1218', '#C9151B', '#E1141A', '#FF6B6E'],
};

const NAMED_ACCENTS = {
  red: null, // uses exact RED_SQUARES
  blue: '#2563EB',
  green: '#16A34A',
  purple: '#9333EA',
  orange: '#EA580C',
  cyan: '#0891B2',
};

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex([r, g, b]) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mix(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex([
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]);
}

function buildAccentSquares(accentHex) {
  return {
    light: [
      mix('#FBF3EC', accentHex, 0.08),
      mix('#FBF3EC', accentHex, 0.25),
      mix('#FBF3EC', accentHex, 0.55),
      accentHex,
      mix(accentHex, '#000000', 0.35),
    ],
    dark: [
      mix('#140A0B', accentHex, 0.1),
      mix('#140A0B', accentHex, 0.32),
      mix('#140A0B', accentHex, 0.62),
      accentHex,
      mix(accentHex, '#FFFFFF', 0.32),
    ],
    portraitLight: [
      mix('#FBF3EC', accentHex, 0.08),
      mix('#FBF3EC', accentHex, 0.18),
      mix('#FBF3EC', accentHex, 0.34),
      mix('#FBF3EC', accentHex, 0.55),
      accentHex,
      mix(accentHex, '#000000', 0.25),
      mix(accentHex, '#000000', 0.52),
    ],
    portraitDark: [
      mix('#140A0B', accentHex, 0.1),
      mix('#140A0B', accentHex, 0.22),
      mix('#140A0B', accentHex, 0.4),
      mix('#140A0B', accentHex, 0.62),
      mix('#140A0B', accentHex, 0.82),
      accentHex,
      mix(accentHex, '#FFFFFF', 0.36),
    ],
  };
}

export function getTheme(mode, accent = 'red') {
  const base = mode === 'dark' ? BASE_DARK : BASE_LIGHT;
  const key = (accent || 'red').toLowerCase();
  const customHex = key.startsWith('#') ? key : NAMED_ACCENTS[key];
  const palette = customHex ? buildAccentSquares(customHex) : RED_SQUARES;

  return {
    ...base,
    squares: mode === 'dark' ? palette.dark : palette.light,
    portrait: mode === 'dark' ? palette.portraitDark : palette.portraitLight,
    accent: mode === 'dark' ? palette.dark[3] : palette.light[3],
    accentBright: mode === 'dark' ? palette.dark[4] : palette.light[3],
  };
}
