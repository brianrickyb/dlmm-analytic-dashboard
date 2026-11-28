/** Current value of a CSS custom property on <html> (resolves to the active theme's value). */
export function cssToken(name: `--${string}`): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
