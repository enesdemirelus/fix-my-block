import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MIN_TOUCH, colors, spacing, type } from '../theme';
import { T } from './T';

/**
 * Standard page scaffold. Native stack headers are OFF app-wide; every screen uses this.
 *  - optional visible "Back" button (56pt, chevron + word)
 *  - optional 3-segment step progress (create flow)
 *  - large left-aligned title + optional subtitle
 *  - scrolling body
 *  - optional sticky footer (the screen's ONE primary action lives here)
 */
interface ScreenProps {
  title?: string;
  subtitle?: string;
  /** Text above the title, e.g. "Step 1 of 3" */
  overline?: string;
  back?: boolean | (() => void);
  backLabel?: string;
  /** Right side of the top bar (e.g. a quiet "Log out" button). */
  right?: React.ReactNode;
  /** Shown at top left when there is no Back button. */
  left?: React.ReactNode;
  /** 1-based current step and total, renders a segmented progress bar. */
  step?: { current: number; total: number };
  footer?: React.ReactNode;
  children?: React.ReactNode;
  /** Set false for screens that manage their own scrolling (lists, maps). */
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
}

export function Screen({
  title,
  subtitle,
  overline,
  back,
  backLabel = 'Back',
  right,
  left,
  step,
  footer,
  children,
  scroll = true,
  contentStyle,
  background = colors.canvas,
}: ScreenProps) {
  const onBack = typeof back === 'function' ? back : () => (router.canGoBack() ? router.back() : router.replace('/'));
  const showTopBar = !!back || !!right || !!left;

  const head = (
    <>
      {showTopBar ? (
        <View style={styles.topBar}>
          {back ? <BackButton label={backLabel} onPress={onBack} /> : (left ?? <View />)}
          {right ?? null}
        </View>
      ) : null}
      {step ? <StepBar current={step.current} total={step.total} /> : null}
      {title ? (
        <View style={[styles.titleBlock, !showTopBar && !step && styles.titleBlockNoBar]}>
          {overline ? <T variant="overline">{overline.toUpperCase()}</T> : null}
          <T variant="title1">{title}</T>
          {subtitle ? <T variant="lead">{subtitle}</T> : null}
        </View>
      ) : null}
    </>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: background }]} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
          {head}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>
          <View style={styles.headPad}>{head}</View>
          {children}
        </View>
      )}
      {footer ? <Footer>{footer}</Footer> : <SafeAreaView edges={['bottom']} />}
    </SafeAreaView>
  );
}

/** compact: no minimum width or right padding, for use inside a pill/box. */
export function BackButton({ label = 'Back', onPress, compact }: { label?: string; onPress: () => void; compact?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.back, compact && styles.backCompact, pressed && { opacity: 0.6 }]}
    >
      <MaterialCommunityIcons name="chevron-left" size={30} color={colors.ink} />
      <T variant="bodyStrong">{label}</T>
    </Pressable>
  );
}

/** Text + icon button for the top bar, styled like Back (no box). */
export function TopBarButton({
  label,
  icon,
  onPress,
  hint,
}: {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress: () => void;
  hint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.topBtn, pressed && { opacity: 0.6 }]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={colors.ink} />
      <T variant="bodyStrong">{label}</T>
    </Pressable>
  );
}

/** Sticky bottom action area with a hairline on top. */
export function Footer({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView edges={['bottom']} style={styles.footer}>
      <View style={styles.footerInner}>{children}</View>
    </SafeAreaView>
  );
}

export function StepBar({ current, total }: { current: number; total: number }) {
  return (
    <View
      style={styles.stepBar}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: current }}
    >
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.stepSeg, { backgroundColor: i < current ? colors.ink : colors.line }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  headPad: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  topBar: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: -spacing.xs },
  topBtn: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.sm },
  backCompact: { minWidth: 0, paddingRight: 0 },
  back: { minHeight: MIN_TOUCH, minWidth: 96, flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  titleBlock: { gap: spacing.xs, paddingTop: spacing.xs },
  titleBlockNoBar: { paddingTop: spacing.xl },
  footer: { backgroundColor: colors.canvas, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.line },
  footerInner: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm, gap: spacing.sm },
  stepBar: { flexDirection: 'row', gap: spacing.xxs + 2 },
  stepSeg: { flex: 1, height: 6, borderRadius: 3 },
});

export const screenText = { ...type };
