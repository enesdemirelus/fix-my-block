import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { api } from '../../api';
import { BigButton } from '../../components/BigButton';
import { ReportRow, RowDivider } from '../../components/ReportRow';
import { Screen, TopBarButton } from '../../components/Screen';
import { Star } from '../../components/Brand';
import { ErrorView, LoadingView, Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { useSession } from '../../session';
import { colors, spacing } from '../../theme';
import type { PublicReport } from '../../types';

export default function GovListScreen() {
  const { user, logout } = useSession();
  const isGov = user?.role === 'gov';
  const [reports, setReports] = useState<PublicReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setReports(await api.listReports('votes'));
    } catch (e: any) {
      setError(e?.message ?? 'Could not load reports. Check your connection and try again.');
    }
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (isGov) load();
    }, [isGov, load]),
  );

  const counts = useMemo(() => {
    const c = { open: 0, inProgress: 0, done: 0 };
    for (const r of reports ?? []) {
      if (r.milestone === 'done') c.done++;
      else if (r.milestone === 'in_progress') c.inProgress++;
      else c.open++;
    }
    return c;
  }, [reports]);

  const onLogout = () => {
    logout();
    router.replace('/');
  };

  if (!isGov) {
    return (
      <Screen
        title="City staff only"
        subtitle="This page is for City of Chicago staff. Please log in as a government worker first."
        footer={<BigButton size="large" label="Go to start" icon="home-outline" onPress={() => router.replace('/')} />}
      />
    );
  }

  const logoutButton = <TopBarButton label="Log out" icon="logout" onPress={onLogout} />;
  const who = (
    <View style={styles.who} accessible accessibilityLabel={`Logged in as ${user.name}`}>
      <Star size={18} />
      <T variant="bodyStrong">{user.name}</T>
    </View>
  );

  const header = (
    <View style={styles.header}>
      {reports ? (
        <View style={styles.stats} accessible accessibilityLabel={`${counts.open} open, ${counts.inProgress} in progress, ${counts.done} done`}>
          <Stat value={counts.open} label="Open" />
          <View style={styles.statRule} />
          <Stat value={counts.inProgress} label="In progress" />
          <View style={styles.statRule} />
          <Stat value={counts.done} label="Done" />
        </View>
      ) : null}
      <View style={styles.actions}>
        <BigButton variant="secondary" label="View map" icon="map-outline" onPress={() => router.push('/map')} style={styles.action} />
        <BigButton
          variant="quiet"
          label="Refresh list"
          loadingLabel="Refreshing…"
          icon="refresh"
          loading={refreshing}
          onPress={refresh}
          style={styles.action}
        />
      </View>
      {error && reports ? <Notice tone="error" text={error} /> : null}
    </View>
  );

  return (
    <Screen
      overline="City staff"
      title="Most wanted fixes"
      subtitle="Sorted by neighbor votes"
      left={who}
      right={logoutButton}
      scroll={false}
    >
      {error && !reports ? (
        <ErrorView message={error} onRetry={refresh} />
      ) : !reports ? (
        <LoadingView message="Loading reports…" />
      ) : (
        <FlatList
          style={styles.flex}
          contentContainerStyle={styles.list}
          data={reports}
          keyExtractor={(r) => r.id}
          ListHeaderComponent={header}
          ListEmptyComponent={<Notice text="No reports yet. New reports from residents will show up here." />}
          ItemSeparatorComponent={RowDivider}
          renderItem={({ item, index }) => (
            <ReportRow report={item} rank={index + 1} onPress={() => router.push(`/gov/${item.id}`)} />
          )}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
        />
      )}
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <T variant="title2">{value}</T>
      <T variant="caption" style={{ color: colors.ink2 }}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  action: { flexGrow: 1, flexBasis: 140, paddingHorizontal: spacing.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.xs, minHeight: 56 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.md },
  stats: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderColor: colors.line,
    paddingVertical: spacing.sm,
  },
  stat: { flex: 1, gap: 2 },
  statRule: { width: StyleSheet.hairlineWidth * 2, backgroundColor: colors.line, marginRight: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
