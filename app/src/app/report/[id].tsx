import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ReportPhoto } from '../../components/ReportPhoto';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError } from '../../api';
import { BigButton } from '../../components/BigButton';
import { MilestoneBadge } from '../../components/MilestoneBadge';
import { MilestoneBar } from '../../components/MilestoneBar';
import { EscalationCard, useEscalationPolling } from '../../components/EscalationCard';
import { BackButton, Footer } from '../../components/Screen';
import { ErrorView, LoadingView, Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { VoteControl } from '../../components/VoteControl';
import { colors, elevation, radius, spacing } from '../../theme';
import { CATEGORY_LABELS, type PublicReport } from '../../types';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} at ${time}`.replace(/ /g, '\u00a0');
}

function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Something went wrong. Please try again.';
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/map'));

/** Floating white "Back" pill over the hero photo. */
function FloatingBack() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.backWrap, { top: insets.top + spacing.sm }]}>
      <View style={styles.backPill}>
        <BackButton onPress={goBack} compact />
      </View>
    </View>
  );
}

export default function ReportDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;

  const [report, setReport] = useState<PublicReport | null>(null);
  useEscalationPolling(report, setReport);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    if (!id) return;
    const n = ++reqId.current;
    setLoading(true);
    setLoadError(null);
    try {
      const r = await api.getReport(id);
      if (n === reqId.current) {
        setReport(r);
        setNotFound(false);
      }
    } catch (e) {
      if (n === reqId.current) {
        const missing = e instanceof ApiError && e.status === 404;
        setNotFound(missing);
        setLoadError(missing ? 'We could not find this problem. It may have been removed.' : errorMessage(e));
      }
    } finally {
      if (n === reqId.current) setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!report) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.plainTop}>
          <BackButton onPress={goBack} />
        </View>
        {loadError ? (
          notFound ? (
            <ErrorView message={loadError} onRetry={goBack} retryLabel="Go back" />
          ) : (
            <ErrorView message={loadError} onRetry={load} />
          )
        ) : (
          <LoadingView message="Loading this problem…" />
        )}
      </SafeAreaView>
    );
  }

  const categoryLabel = CATEGORY_LABELS[report.category];
  const when = formatDateTime(report.createdAt);
  const reporter = report.reporterName || 'Anonymous';
  return (
    <View style={styles.root}>
      <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
        <ReportPhoto
          url={report.photoUrl}
          category={report.category}
          style={styles.hero}
          label={`Photo of the problem: ${categoryLabel}`}
        />

        <View style={styles.content}>
          <View style={styles.group}>
            <T variant="title1">{categoryLabel}</T>
            <MilestoneBadge milestone={report.milestone} />
          </View>

          <View style={styles.groupTight}>
            {report.address ? (
              <View style={styles.addressRow}>
                <MaterialCommunityIcons name="map-marker-outline" size={24} color={colors.ink} style={styles.addrIcon} />
                <T variant="bodyStrong" style={styles.flex}>
                  {report.address}
                </T>
              </View>
            ) : null}
            <T variant="caption">
              Reported by {reporter}
              {when ? ` · ${when}` : ''}
            </T>
          </View>

          {report.description ? (
            <View style={styles.quote}>
              <T variant="body">{report.description}</T>
            </View>
          ) : null}

          {loadError ? <Notice tone="error" text={`Could not refresh. ${loadError}`} /> : null}

          <View style={styles.group}>
            <View style={styles.sectionHead}>
              <T variant="title3">Progress</T>
              {loading ? (
                <View style={styles.updating} accessibilityLiveRegion="polite">
                  <ActivityIndicator size="small" color={colors.ink3} />
                  <T variant="caption">Updating…</T>
                </View>
              ) : null}
            </View>
            <MilestoneBar milestone={report.milestone} updatedAt={report.milestoneUpdatedAt} />
          </View>

          <View style={styles.group}>
            <T variant="title3">City contact</T>
            <EscalationCard report={report} />
          </View>
        </View>
      </ScrollView>

      <FloatingBack />

      <Footer>
        <VoteControl report={report} onChange={setReport} />
      </Footer>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xl },
  hero: { width: '100%', height: 300, backgroundColor: colors.sunken },
  backWrap: { position: 'absolute', left: spacing.md },
  backPill: {
    backgroundColor: colors.canvas,
    borderRadius: radius.pill,
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
    ...elevation.raised,
  },
  plainTop: { paddingHorizontal: spacing.md },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg },
  group: { gap: spacing.sm },
  groupTight: { gap: spacing.xs },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  addrIcon: { marginTop: 1 },
  quote: { borderLeftWidth: 4, borderLeftColor: colors.line, paddingLeft: spacing.md, paddingVertical: spacing.xxs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
  updating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
