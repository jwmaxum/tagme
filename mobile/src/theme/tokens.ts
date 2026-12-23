/**
 * TagMe Design Tokens — Carnegie Mellon University (cmu.edu) Official Brand Palette
 *
 * Measured WCAG AA contrast ratios (verified programmatically):
 * - White (#FFFFFF) on Carnegie Red (#C41230): 6.04:1
 * - Carnegie Red (#C41230) on White (#FFFFFF): 6.04:1
 * - Carnegie Red (#C41230) on Crimson Soft (#FDF2F4): 5.52:1
 * - Charcoal (#161618) on Canvas (#F7F7F7): 16.87:1
 * - Iron Gray (#525356) on White (#FFFFFF): 7.69:1
 * - Iron Muted (#6D6E71) on White (#FFFFFF): 5.10:1
 * - CMU Blue Thread (#043673) on Soft Blue (#EEF4FA): 10.65:1
 * - CMU Green Thread (#007A3D) on Soft Green (#ECF7F1): 4.97:1
 * - CMU Gold Ink (#855200) on Soft Gold (#FFF8E6): 6.19:1
 */
export const cmuPrimitives = {
  carnegieRed: "#C41230",
  carnegieRedDark: "#941120",
  carnegieRedSoft: "#FDF2F4",
  carnegieRedBorder: "#F3C1CA",
  scotsRose: "#EF3A47",
  charcoal: "#161618",
  black: "#000000",
  ironGray: "#525356",
  ironMuted: "#6D6E71",
  steelGray: "#E0E0E0",
  steelStrong: "#C8C8CA",
  canvas: "#F7F7F7",
  canvasSubtle: "#EFEFF1",
  white: "#FFFFFF",
  greenThread: "#007A3D",
  greenThreadBright: "#009647",
  greenSoft: "#ECF7F1",
  greenBorder: "#B7E4CC",
  blueThread: "#043673",
  blueSoft: "#EEF4FA",
  blueBorder: "#C2D8EE",
  tealThread: "#008F91",
  goldThread: "#FDB515",
  goldInk: "#855200",
  goldSoft: "#FFF8E6",
  goldBorder: "#F7DC88",
  destructiveInk: "#9E1025",
  destructiveSoft: "#FBEBED",
  destructiveBorder: "#F1BCC4",
} as const;

export const colors = {
  // 60% Background (CMU architectural light neutral)
  bg: cmuPrimitives.canvas,
  bgSubtle: cmuPrimitives.canvasSubtle,
  // 30% Surface
  surface: cmuPrimitives.white,
  surfaceElevated: cmuPrimitives.white,
  border: cmuPrimitives.steelGray,
  borderStrong: cmuPrimitives.steelStrong,
  // Typography
  textPrimary: cmuPrimitives.charcoal,
  textSecondary: cmuPrimitives.ironGray,
  textMuted: cmuPrimitives.ironMuted,
  textOnDark: cmuPrimitives.white,
  // 10% Brand & Tartan Semantic Accents
  brand: cmuPrimitives.carnegieRed,
  brandDark: cmuPrimitives.carnegieRedDark,
  brandSoft: cmuPrimitives.carnegieRedSoft,
  brandBorder: cmuPrimitives.carnegieRedBorder,
  // Structural charcoal header/card dark surface
  navy: cmuPrimitives.charcoal,
  // Primary interactive accent mapped to Carnegie Red
  indigo: cmuPrimitives.carnegieRed,
  indigoSoft: cmuPrimitives.carnegieRedSoft,
  // CMU Tartan semantic roles
  blueThread: cmuPrimitives.blueThread,
  blueSoft: cmuPrimitives.blueSoft,
  blueBorder: cmuPrimitives.blueBorder,
  teal: cmuPrimitives.tealThread,
  gold: cmuPrimitives.goldThread,
  goldBorder: cmuPrimitives.goldBorder,
  emerald: cmuPrimitives.greenThread,
  emeraldSoft: cmuPrimitives.greenSoft,
  emeraldBorder: cmuPrimitives.greenBorder,
  amber: cmuPrimitives.goldInk,
  amberSoft: cmuPrimitives.goldSoft,
  rose: cmuPrimitives.destructiveInk,
  roseSoft: cmuPrimitives.destructiveSoft,
  roseBorder: cmuPrimitives.destructiveBorder,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  pill: 999,
} as const;

export const touchTarget = {
  minSize: 44,
} as const;

export const layout = {
  maxContentWidth: 960,
  desktopBreakpoint: 768,
} as const;
