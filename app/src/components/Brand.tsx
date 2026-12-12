import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { colors, spacing } from '../theme';
import { T } from './T';

/** Six-pointed Chicago-flag star. Decorative. */
export function Star({ size = 28, color = colors.star }: { size?: number; color?: string }) {
  const R = 50;
  const r = 22;
  const pts = Array.from({ length: 12 }, (_, i) => {
    const a = (Math.PI / 6) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    return `${50 + rad * Math.cos(a)},${50 + rad * Math.sin(a)}`;
  }).join(' ');
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Polygon points={pts} fill={color} />
      </Svg>
    </View>
  );
}

/** Two sky-blue stripes from the Chicago flag. Decorative divider. */
export function FlagStripes({ width = 56 }: { width?: number }) {
  return (
    <View style={{ gap: 4, width }} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.stripe} />
      <View style={styles.stripe} />
    </View>
  );
}

/** Wordmark: star + "Fix My Block". */
export function Wordmark({ size = 'large' }: { size?: 'large' | 'small' }) {
  const big = size === 'large';
  return (
    <View style={styles.wordmark} accessible accessibilityRole="header" accessibilityLabel="Fix My Block">
      <Star size={big ? 34 : 22} />
      <T variant={big ? 'display' : 'title3'} accessibilityRole="none">
        Fix My Block
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  stripe: { height: 6, borderRadius: 3, backgroundColor: colors.sky },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
