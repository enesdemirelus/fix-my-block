import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MILESTONE_COLORS, MILESTONE_ICONS, colors, fonts, radius, spacing, type } from '../theme';
import { MILESTONES, MILESTONE_LABELS, type Milestone } from '../types';

export const MILESTONE_HINTS: Record<Milestone, string> = {
  reported: 'A neighbor sent this in.',
  seen: 'The city has looked at it.',
  discussed: 'The city is planning a fix.',
  in_progress: 'A crew is working on it.',
  done: 'Fixed.',
};

/**
 * Flat, horizontal progress: Reported > Seen > Discussed > In progress > Done.
 * Row 1: five flat segments, filled in each step's color up to the current step.
 * Row 2: the step icon under each segment (current one in a filled circle).
 * Row 3: plain text — current step name + "Now" + one-line meaning, and what comes next.
 * Labels for every step don't fit across a phone at 18pt, so the text summary carries the words;
 * color is never the only signal (icon + text + filled segments).
 */
export function MilestoneBar({ milestone, updatedAt }: { milestone: Milestone; updatedAt?: string }) {
  const current = MILESTONES.indexOf(milestone);
  const color = MILESTONE_COLORS[milestone];
  const next = MILESTONES[current + 1];
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Progress: step ${current + 1} of 5, ${MILESTONE_LABELS[milestone]}. ${MILESTONE_HINTS[milestone]}${
        next ? ` Next: ${MILESTONE_LABELS[next]}.` : ''
      }`}
    >
      <View style={styles.track}>
        {MILESTONES.map((m, i) => {
          const reached = i <= current;
          const now = i === current;
          return (
            <View key={m} style={styles.col}>
              <View style={[styles.seg, { backgroundColor: reached ? MILESTONE_COLORS[m] : colors.line }]} />
              <View
                style={[
                  styles.iconWrap,
                  now && { backgroundColor: MILESTONE_COLORS[m] },
                ]}
              >
                <MaterialCommunityIcons
                  name={MILESTONE_ICONS[m]}
                  size={now ? 20 : 22}
                  color={now ? '#FFFFFF' : reached ? MILESTONE_COLORS[m] : colors.lineStrong}
                />
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.summary}>
        <View style={styles.nowRow}>
          <Text style={[type.title3, { color: colors.ink }]}>{MILESTONE_LABELS[milestone]}</Text>
          <View style={[styles.nowTag, { backgroundColor: color }]}>
            <Text style={styles.nowText}>Now</Text>
          </View>
          <Text style={type.caption}>
            Step {current + 1} of 5{updatedAt ? ` · since ${formatShort(updatedAt)}` : ''}
          </Text>
        </View>
        <Text style={type.body}>{MILESTONE_HINTS[milestone]}</Text>
        {next ? (
          <Text style={[type.caption, { color: colors.ink2 }]}>Next: {MILESTONE_LABELS[next]}</Text>
        ) : null}
      </View>
    </View>
  );
}

function formatShort(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  track: { flexDirection: 'row', gap: spacing.xxs + 2 },
  col: { flex: 1, alignItems: 'center', gap: spacing.xs },
  seg: { alignSelf: 'stretch', height: 8, borderRadius: radius.pill },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  summary: { gap: 4 },
  nowRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  nowTag: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 1 },
  nowText: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: '#FFFFFF' },
});
