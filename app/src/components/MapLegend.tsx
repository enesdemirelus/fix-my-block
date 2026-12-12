import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MILESTONE_COLORS, MILESTONE_ICONS, colors, radius, spacing } from '../theme';
import { MILESTONES, MILESTONE_LABELS } from '../types';
import { T } from './T';

/**
 * Key for the map pins: each step drawn exactly like its pin (colored circle + white icon)
 * next to a plain label. Wraps onto more lines when space runs out (never scrolls sideways).
 */
export function MapLegend() {
  const summary = MILESTONES.map((m, i) => `step ${i + 1}, ${MILESTONE_LABELS[m]}`).join('; ');
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`What the pin colors mean: ${summary}.`}>
      {MILESTONES.map((m) => (
        <View key={m} style={styles.item} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={[styles.dot, { backgroundColor: MILESTONE_COLORS[m] }]}>
            <MaterialCommunityIcons name={MILESTONE_ICONS[m]} size={15} color={colors.inverse} />
          </View>
          <T variant="body">{MILESTONE_LABELS[m]}</T>
        </View>
      ))}
    </View>
  );
}

const DOT = 26;
const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30 },
  dot: { width: DOT, height: DOT, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
