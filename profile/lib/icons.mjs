import * as simpleIcons from 'simple-icons';

// Simple 24x24 line-icon fallbacks when simple-icons does not have a slug.
const FALLBACK_PATHS = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 7l9 6 9-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11v5M8 8v.01M12 16v-5M12 13a2.5 2.5 0 0 1 5 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  terminal:
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 9l3 3-3 3M12 15h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};

const SLUG_TO_EXPORT = new Map();
for (const [key, value] of Object.entries(simpleIcons)) {
  if (key.startsWith('si') && value && typeof value === 'object' && value.slug) {
    SLUG_TO_EXPORT.set(value.slug.toLowerCase(), value);
  }
}

/**
 * Returns inner SVG markup (24x24 coordinate space) for a given icon slug.
 */
export function getIconMarkup(slug, color) {
  const key = (slug || '').toLowerCase().trim();
  const si = SLUG_TO_EXPORT.get(key);
  if (si?.path) {
    return `<path d="${si.path}" fill="${color}"/>`;
  }

  const fallback = FALLBACK_PATHS[key] ?? FALLBACK_PATHS.terminal;
  return fallback.replaceAll('currentColor', color);
}
