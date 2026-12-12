import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MILESTONE_COLORS, MILESTONE_ICONS, fonts, radius, spacing } from '../theme';
import { MILESTONES, MILESTONE_LABELS, type Milestone } from '../types';

export function milestoneStep(m: Milestone) {
  return MILESTONES.indexOf(m) + 1;
}

/** Pill: colored, white icon + word ("Seen"). No bare numbers (they read as counts on a map). */
export function MilestoneBadge({ milestone }: { milestone: Milestone }) {
  return (
    <View
      style={[styles.pill, { backgroundColor: MILESTONE_COLORS[milestone] }]}
      accessible
      accessibilityLabel={`Step ${milestoneStep(milestone)} of 5: ${MILESTONE_LABELS[milestone]}`}
    >
      <MaterialCommunityIcons name={MILESTONE_ICONS[milestone]} size={18} color="#FFFFFF" />
      <Text style={styles.text}>{MILESTONE_LABELS[milestone]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
  },
  text: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: '#FFFFFF' },
});
