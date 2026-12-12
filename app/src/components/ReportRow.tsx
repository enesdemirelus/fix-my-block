import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ReportPhoto } from './ReportPhoto';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '../theme';
import { CATEGORY_LABELS, MILESTONE_LABELS, type PublicReport } from '../types';
import { MilestoneBadge, milestoneStep } from './MilestoneBadge';

/**
 * One report as a list row: photo, category, address, votes, step badge.
 * Used in the map's list sheet and in the government list.
 * `rank` shows a big "#1" column (government list, sorted by votes).
 */
export function ReportRow({ report, onPress, rank }: { report: PublicReport; onPress: () => void; rank?: number }) {
  const down = report.downvotes ?? 0;
  const votes = `${report.votes} up${down ? `, ${down} down` : ''}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${rank ? `Number ${rank}. ` : ''}${CATEGORY_LABELS[report.category]} at ${report.address}. ${votes}. Step ${milestoneStep(report.milestone)} of 5: ${MILESTONE_LABELS[report.milestone]}.`}
      accessibilityHint="Opens the details"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.sunken }]}
    >
      {rank ? (
        <Text style={styles.rank} accessibilityElementsHidden>
          #{rank}
        </Text>
      ) : null}
      <ReportPhoto url={report.photoUrl} category={report.category} style={styles.thumb} compact />
      <View style={styles.body}>
        <Text style={type.bodyStrong}>{CATEGORY_LABELS[report.category]}</Text>
        <Text style={type.caption}>{report.address}</Text>
        <View style={styles.meta}>
          <MilestoneBadge milestone={report.milestone} />
          <View style={styles.votes}>
            <MaterialCommunityIcons name="arrow-up-bold-outline" size={20} color={colors.ink2} />
            <Text style={[type.bodyStrong, { color: colors.ink2 }]}>{report.votes}</Text>
            {down ? (
              <>
                <MaterialCommunityIcons name="arrow-down-bold-outline" size={20} color={colors.ink2} style={{ marginLeft: 6 }} />
                <Text style={[type.bodyStrong, { color: colors.ink2 }]}>{down}</Text>
              </>
            ) : null}
          </View>
        </View>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={26} color={colors.ink3} style={{ alignSelf: 'center' }} />
    </Pressable>
  );
}

export function RowDivider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm, minHeight: 88, alignItems: 'flex-start' },
  rank: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, color: colors.ink, minWidth: 44, textAlign: 'left', paddingTop: 2 },
  thumb: { width: 76, height: 76, borderRadius: radius.control, backgroundColor: colors.sunken },
  body: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, marginTop: 2 },
  votes: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.line },
});
