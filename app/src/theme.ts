import type { TextStyle } from 'react-native';
import type { Milestone } from './types';

/**
 * FIX MY BLOCK — DESIGN SYSTEM
 * One choice per axis. Do not invent new values in screens; add a token here instead.
 *
 * Identity: Chicago civic. Navy ink for text + primary actions, Chicago-flag sky blue
 * as a decorative stripe only (never text), Chicago-flag red only in the star mark.
 * Typeface: Public Sans (U.S. government open typeface, built for legibility).
 *
 * Contrast (checked): ink 17.3:1, ink2 9.6:1, ink3 5.8:1, every milestone color >= 5.3:1 with white.
 */

export const colors = {
  // text
  ink: '#0F1B2D', // primary text, primary buttons
  ink2: '#3A4656', // secondary text
  ink3: '#5B6676', // tertiary text (still AA)
  inverse: '#FFFFFF',

  // surfaces
  canvas: '#FFFFFF',
  sunken: '#F2F4F7', // grouped backgrounds, image placeholders
  line: '#DDE2E8', // hairline dividers / card borders (decorative)
  lineStrong: '#7A8594', // borders that carry meaning (inputs, outline buttons) >= 3:1

  // brand (decorative only)
  sky: '#41B6E6', // Chicago flag stripe
  star: '#E4002B', // Chicago flag star
  skyTint: '#E8F5FC', // highlight surface (staff entry), ink text on it 16:1

  // semantic
  danger: '#C8102E',
  dangerDeep: '#9E0B22',
  success: '#17713A',
  successTint: '#E7F3EC',
  warningTint: '#FFF4D6',
  disabledBg: '#E6E9EE',
  disabledText: '#4A5463',
  focus: '#41B6E6',
  scrim: 'rgba(15,27,45,0.45)',

  // --- legacy aliases (kept so older imports compile; prefer the names above) ---
  bg: '#FFFFFF',
  surface: '#F2F4F7',
  border: '#DDE2E8',
  text: '#0F1B2D',
  textMuted: '#3A4656',
  primary: '#0F1B2D',
  primaryText: '#FFFFFF',
  secondaryBg: '#FFFFFF',
  secondaryText: '#0F1B2D',
  dangerText: '#FFFFFF',
  overlay: 'rgba(15,27,45,0.45)',
};

/** Milestone colors. All >= 5.3:1 against white, so white numbers/text sit on top. */
export const MILESTONE_COLORS: Record<Milestone, string> = {
  reported: '#59636F', // gray
  seen: '#1F5FAD', // blue
  discussed: '#6C3BA5', // purple
  in_progress: '#B04E06', // orange
  done: '#17713A', // green
};

/**
 * Milestone icons (MaterialCommunityIcons). Shown INSIDE pins/badges instead of step numbers,
 * because a number in a map circle reads as "N reports here".
 */
export const MILESTONE_ICONS = {
  reported: 'flag-variant',
  seen: 'eye',
  discussed: 'forum',
  in_progress: 'wrench',
  done: 'check-bold',
} as const satisfies Record<Milestone, string>;

/** 4-pt grid. */
export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 48 };

/** Radius by role — never mix. */
export const radius = {
  control: 12, // buttons, inputs, tiles
  card: 16, // cards, photos inside content
  sheet: 24, // bottom sheet top corners
  pill: 999, // badges, chips, pins
  // legacy aliases
  sm: 12,
  md: 12,
  lg: 16,
};

/** The ONLY elevation in the app: floating surfaces over the map (sheet, map controls). */
export const elevation = {
  floating: { boxShadow: '0 -6px 24px rgba(15,27,45,0.12)' } as const,
  raised: { boxShadow: '0 4px 14px rgba(15,27,45,0.16)' } as const,
};

export const fonts = {
  regular: 'PublicSans_400Regular',
  medium: 'PublicSans_500Medium',
  semibold: 'PublicSans_600SemiBold',
  bold: 'PublicSans_700Bold',
  extrabold: 'PublicSans_800ExtraBold',
};

/**
 * Type scale (ratio ~1.2, base 18). Body is regular weight; weight is for hierarchy only.
 * Never below 18. Never set allowFontScaling={false}.
 */
export const type: Record<
  'display' | 'title1' | 'title2' | 'title3' | 'lead' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'overline',
  TextStyle
> = {
  display: { fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 44, letterSpacing: -1, color: colors.ink },
  title1: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6, color: colors.ink },
  title2: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3, color: colors.ink },
  title3: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, color: colors.ink },
  lead: { fontFamily: fonts.regular, fontSize: 20, lineHeight: 28, color: colors.ink2 },
  body: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 26, color: colors.ink },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26, color: colors.ink },
  label: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 24, color: colors.ink }, // buttons
  caption: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 24, color: colors.ink3 },
  overline: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 22, letterSpacing: 0.6, color: colors.ink3 },
};

/** Legacy numeric sizes (prefer `type`). */
export const font = { body: 18, bodyLarge: 20, button: 19, title: 26, hero: 40, small: 18 };

/** Minimum touch target height (pt). */
export const MIN_TOUCH = 56;
/** Primary buttons. */
export const BIG_TOUCH = 64;
