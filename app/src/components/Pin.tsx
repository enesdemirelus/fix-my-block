import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MILESTONE_COLORS, MILESTONE_ICONS, colors, elevation, radius } from '../theme';
import type { Milestone } from '../types';

/**
 * Round map pin: step color + white step icon + white ring + raised shadow.
 * No numbers inside (a number in a circle reads as "N reports here").
 * Purely visual; the Marker carries the accessibility label.
 */
export function Pin({ milestone }: { milestone: Milestone }) {
  return (
    <View
      style={[styles.pin, { backgroundColor: MILESTONE_COLORS[milestone] }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <MaterialCommunityIcons name={MILESTONE_ICONS[milestone]} size={19} color={colors.inverse} />
    </View>
  );
}

const SIZE = 38;
const styles = StyleSheet.create({
  pin: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: colors.inverse,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.raised,
  },
});
