import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ReportPhoto } from '../../components/ReportPhoto';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '../../api';
import { BigButton } from '../../components/BigButton';
import { MilestoneBadge } from '../../components/MilestoneBadge';
import { MilestoneBar } from '../../components/MilestoneBar';
import { EscalationCard, useEscalationPolling } from '../../components/EscalationCard';
import { RowDivider } from '../../components/ReportRow';
import { Screen } from '../../components/Screen';
import { ErrorView, LoadingView, Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { useSession } from '../../session';
import { MIN_TOUCH, colors, radius, spacing } from '../../theme';
import { CATEGORY_LABELS, MILESTONES, MILESTONE_LABELS, type Milestone, type PublicReport } from '../../types';

export default function GovUpdateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const [report, setReport] = useState<PublicReport | null>(null);
  useEscalationPolling(report, setReport);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState<Milestone | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setReport(await api.getReport(String(id)));
    } catch (e: any) {
      setLoadError(e?.message ?? 'Could not load this report. Check your connection and try again.');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (m: Milestone) => {
    setSaving(m);
    setMessage(null);
    try {
      const updated = await api.setMilestone(String(id), m);
      setReport(updated);
      setMessage({ text: `Updated to ${MILESTONE_LABELS[m]}.`, ok: true });
    } catch (e: any) {
      setMessage({ text: e?.message ?? 'Could not update. Please try again.', ok: false });
    } finally {
      setSaving(null);
    }
  };

  if (user?.role !== 'gov') {
    return (
      <Screen
        back
        title="City staff only"
        subtitle="This page is for City of Chicago staff. Please log in as a government worker first."
        footer={<BigButton size="large" label="Go to start" icon="home-outline" onPress={() => router.replace('/')} />}
      />
    );
  }
  if (loadError && !report) {
    return (
      <Screen back scroll={false}>
        <ErrorView message={loadError} onRetry={load} />
      </Screen>
    );
  }
  if (!report) {
    return (
      <Screen back scroll={false}>
        <LoadingView message="Loading report…" />
      </Screen>
    );
  }

  const current = MILESTONES.indexOf(report.milestone);
  const next: Milestone | undefined = MILESTONES[current + 1];
  const category = CATEGORY_LABELS[report.category];
  const down = report.downvotes ?? 0;
  const agree = `${report.votes} up ${report.votes === 1 ? 'vote' : 'votes'}${down ? ` · ${down} down` : ''}`;

  const footer = next ? (
    <BigButton
      size="large"
      variant={next === 'done' ? 'success' : 'primary'}
      icon={next === 'done' ? 'check' : 'arrow-right'}
      iconRight={next !== 'done'}
      label={next === 'done' ? 'Mark as Done' : `Move to next step: ${MILESTONE_LABELS[next]}`}
      loading={saving === next}
      loadingLabel="Saving…"
      disabled={saving !== null}
      onPress={() => update(next)}
    />
  ) : undefined;

  return (
    <Screen back footer={footer}>
      <ReportPhoto
        url={report.photoUrl}
        category={report.category}
        style={styles.photo}
        label={`Photo of the ${category.toLowerCase()} problem`}
      />

      <View style={styles.titleBlock}>
        <T variant="title1">{category}</T>
        <T variant="lead">{report.address}</T>
        <View style={styles.agree}>
          <MaterialCommunityIcons name="account-group-outline" size={24} color={colors.ink2} />
          <T variant="bodyStrong" style={{ color: colors.ink2 }}>
            {agree}
          </T>
        </View>
      </View>

      {message ? (
        <Notice tone={message.ok ? 'success' : 'error'} text={message.text} />
      ) : report.milestone === 'done' ? (
        <Notice tone="success" text="This is fixed. You can still change the step below if needed." />
      ) : null}

      <MilestoneBar milestone={report.milestone} updatedAt={report.milestoneUpdatedAt} />

      {report.escalation?.status === 'sent' ? <EscalationCard report={report} /> : null}

      <View style={styles.section}>
        <T variant="title3">Or choose a step</T>
        <View accessibilityRole="radiogroup">
          {MILESTONES.map((m, i) => {
            const isNow = m === report.milestone;
            const isSaving = saving === m;
            return (
              <React.Fragment key={m}>
                {i > 0 ? <RowDivider /> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={MILESTONE_LABELS[m]}
                  accessibilityHint={isNow ? 'This is the current step' : `Sets progress to ${MILESTONE_LABELS[m]}`}
                  accessibilityState={{ checked: isNow, disabled: isNow || saving !== null, busy: isSaving }}
                  disabled={isNow || saving !== null}
                  onPress={() => update(m)}
                  style={({ pressed }) => [styles.radioRow, pressed && { backgroundColor: colors.sunken }]}
                >
                  <View style={[styles.radio, isNow && styles.radioOn]}>{isNow ? <View style={styles.radioDot} /> : null}</View>
                  <MilestoneBadge milestone={m} />
                  <View style={styles.flex} />
                  {isSaving ? (
                    <ActivityIndicator color={colors.ink} />
                  ) : isNow ? (
                    <T variant="bodyStrong">Now</T>
                  ) : null}
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  photo: { width: '100%', height: 220, borderRadius: radius.card, backgroundColor: colors.sunken },
  titleBlock: { gap: spacing.xxs },
  agree: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  section: { gap: spacing.xs, marginTop: spacing.xs },
  radioRow: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  radio: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.ink },
  radioDot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: colors.ink },
});
