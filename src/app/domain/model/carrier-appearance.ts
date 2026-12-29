/** Maximum pixel length of the longer edge of a stored custom carrier image. */
export const CARRIER_IMAGE_MAX_EDGE = 256;

/** JPEG quality (0–1) for stored custom carrier images. */
export const CARRIER_IMAGE_QUALITY = 0.85;

/** Fallback ribbon color for unknown carrier IDs. */
export const FALLBACK_CARRIER_COLOR = '#6B7280';

/** Curated swatch palette offered in the carrier appearance settings UI. */
export const CARRIER_COLOR_PRESETS = [
  '#FFCC00',
  '#E5A800',
  '#F97316',
  '#DC0032',
  '#D52B1E',
  '#EC4899',
  '#7C3AED',
  '#003399',
  '#0091D5',
  '#0D9488',
  '#16A34A',
  '#644117',
  '#6B7280',
  '#1F2937',
] as const;

export interface CarrierAppearanceOverride {
  readonly color?: string;
  readonly imageId?: string;
}

export interface ResolvedCarrierAppearance {
  readonly carrierId: string;
  readonly color: string;
  readonly defaultColor: string;
  readonly imageId?: string;
  readonly isCustomColor: boolean;
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export function normalizeHexColor(input: string): string | undefined {
  const trimmed = input.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : undefined;
}
