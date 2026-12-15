export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

export const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/** Returns true for #RRGGBB or #RRGGBBAA strings. */
export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value);
}

function parseChannel(str: string, start: number): number {
  const value = Number.parseInt(str.slice(start, start + 2), 16);
  return Number.isNaN(value) ? 255 : value;
}

/**
 * Parse #RRGGBB or #RRGGBBAA into {r,g,b,a}.
 * Invalid inputs fall back to opaque white.
 */
export function parseColorRGBA(hex: string): RGBA {
  if (!isValidHexColor(hex)) return { r: 255, g: 255, b: 255, a: 255 };
  const str = hex.slice(1);
  return {
    r: parseChannel(str, 0),
    g: parseChannel(str, 2),
    b: parseChannel(str, 4),
    a: str.length === 8 ? parseChannel(str, 6) : 255,
  };
}

/**
 * Returns true if the color string has a non-fully-opaque alpha channel.
 */
export function colorHasAlpha(hex: string): boolean {
  return parseColorRGBA(hex).a < 255;
}
