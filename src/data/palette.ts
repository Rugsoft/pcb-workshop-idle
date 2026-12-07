/**
 * Locked 16-color electronics workshop palette.
 * Every diorama pixel must come from this table so v1 procedural art and
 * Phase 2 PNG sprites stay visually consistent.
 */
export const PALETTE = {
  ink: '#080a0d',
  slateDark: '#141a20',
  slateMid: '#232c36',
  steelLight: '#3c4a58',
  solderTin: '#aab8c4',
  paperBeige: '#d9cba6',
  pcbDarkGreen: '#0d3326',
  pcbGreen: '#14573c',
  pcbLightGreen: '#1e7a53',
  copperDark: '#8c5a24',
  copper: '#c98a3c',
  gold: '#f0c060',
  ledRed: '#e5484d',
  ledAmber: '#f5a524',
  ledCyan: '#3fd0d8',
  silkWhite: '#e6eee7',
} as const;

export type PaletteColorName = keyof typeof PALETTE;
