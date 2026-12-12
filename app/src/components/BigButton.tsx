import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BIG_TOUCH, MIN_TOUCH, colors, radius, spacing, type } from '../theme';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * primary   = navy ink fill (one per screen)
 * secondary = white with ink outline
 * quiet     = light gray fill, for low-stakes actions (Log out, Refresh)
 * danger    = red fill
 * success   = green fill
 * onDark    = white fill, ink text (on red/dark screens)
 * outline   = alias of secondary
 * plain     = text-only (underlined), for top-bar actions like Cancel
 */
type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'success' | 'onDark' | 'outline' | 'plain';

interface Props {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** Put the icon after the label (e.g. "Next" + arrow). */
  iconRight?: boolean;
  variant?: Variant;
  /** 'huge' = 88pt + title-size label (emergency), 'large' = 64pt, 'normal' = 56pt */
  size?: 'huge' | 'large' | 'normal';
  disabled?: boolean;
  loading?: boolean;
  /** Text shown next to the spinner while loading, e.g. "Sending…" */
  loadingLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  /** Override fill (e.g. milestone color). Must be >= 4.5:1 with white. */
  color?: string;
  /** Override text/icon color (e.g. red text on a white "Call 911" button). */
  textColor?: string;
  /** Left-align content (for list-like buttons). */
  align?: 'center' | 'left';
}

/** `edge` = solid darker bottom edge (tactile, GOV.UK-style). Pressing pushes the button down onto it. */
const V: Record<Variant, { bg: string; fg: string; border?: string; edge?: string }> = {
  primary: { bg: colors.ink, fg: colors.inverse, edge: '#000000' },
  secondary: { bg: colors.canvas, fg: colors.ink, border: colors.ink, edge: colors.ink },
  outline: { bg: colors.canvas, fg: colors.ink, border: colors.ink, edge: colors.ink },
  quiet: { bg: colors.sunken, fg: colors.ink },
  danger: { bg: colors.danger, fg: colors.inverse, edge: colors.dangerDeep },
  success: { bg: colors.success, fg: colors.inverse, edge: '#0E4A26' },
  onDark: { bg: colors.canvas, fg: colors.ink, edge: 'rgba(0,0,0,0.35)' },
  plain: { bg: 'transparent', fg: colors.ink },
};

/** Large labelled button. Icon is always paired with text. Disabled = solid gray (no fading). */
export function BigButton({
  label,
  onPress,
  icon,
  iconRight,
  variant = 'primary',
  size = 'normal',
  disabled,
  loading,
  loadingLabel,
  accessibilityHint,
  style,
  color,
  textColor,
  align = 'center',
}: Props) {
  const v = V[variant];
  const off = !!disabled && !loading;
  const bg = off ? colors.disabledBg : color ?? v.bg;
  const fg = off ? colors.disabledText : textColor ?? (color ? colors.inverse : v.fg);
  const border = off ? undefined : v.border;
  const shown = loading && loadingLabel ? loadingLabel : label;
  const iconEl = loading ? (
    <ActivityIndicator color={fg} />
  ) : icon ? (
    <MaterialCommunityIcons name={icon} size={size === 'huge' ? 34 : 24} color={fg} />
  ) : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shown}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { minHeight: size === 'huge' ? 88 : size === 'large' ? BIG_TOUCH : MIN_TOUCH, backgroundColor: bg },
        variant === 'plain' ? { paddingHorizontal: spacing.xs } : null,
        border ? { borderWidth: 2, borderColor: border } : null,
        !off && v.edge && !color ? { boxShadow: `0 ${pressed ? 1 : 3}px 0 ${v.edge}` } : null,
        !off && color ? { boxShadow: `0 ${pressed ? 1 : 3}px 0 rgba(0,0,0,0.35)` } : null,
        pressed ? styles.pressed : null,
        style,
      ]}
    >
      <View style={[styles.row, align === 'left' && styles.left]}>
        {!iconRight ? iconEl : null}
        <Text style={[size === 'huge' ? type.title2 : type.label, variant === 'plain' && styles.underline, { color: fg, textAlign: align === 'left' ? 'left' : 'center', flexShrink: 1 }]}>{shown}</Text>
        {iconRight ? iconEl : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  left: { justifyContent: 'flex-start' },
  pressed: { transform: [{ translateY: 2 }] },
  underline: { textDecorationLine: 'underline' },
});
