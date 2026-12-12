import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError } from '../api';
import { BigButton, type IconName } from '../components/BigButton';
import { Star } from '../components/Brand';
import { ChicagoMap, clampToChicago, type ChicagoMapHandle } from '../components/ChicagoMap';
import { MapLegend } from '../components/MapLegend';
import { Pin } from '../components/Pin';
import { ReportRow, RowDivider } from '../components/ReportRow';
import { Notice } from '../components/StateViews';
import { T } from '../components/T';
import { useSession } from '../session';
import { MIN_TOUCH, colors, elevation, radius, spacing } from '../theme';
import { CATEGORY_LABELS, MILESTONES, MILESTONE_LABELS, type PublicReport } from '../types';

type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };

/** The whole city. */
const CHICAGO_REGION: Region = {
  latitude: 41.835,
  longitude: -87.72,
  latitudeDelta: 0.45,
  longitudeDelta: 0.62,
};
const MIN_DELTA = 0.002;
const MAX_DELTA = 1.6;

function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Something went wrong. Please try again.';
}

/** Small white pill floating over the map. Interactive when onPress is given. */
function MapPill({
  icon,
  label,
  onPress,
  hint,
  leading,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  hint?: string;
  leading?: React.ReactNode;
}) {
  const content = (
    <>
      {leading}
      {icon ? <MaterialCommunityIcons name={icon} size={22} color={onPress ? colors.ink2 : colors.ink} /> : null}
      <T variant="bodyStrong" style={onPress ? { color: colors.ink2 } : undefined}>
        {label}
      </T>
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.pill} accessible accessibilityLabel={`Logged in as ${label}`}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && { backgroundColor: colors.sunken }]}
    >
      {content}
    </Pressable>
  );
}

export default function MapScreen() {
  const { user, logout, isGuest, canReport } = useSession();
  const isGov = user?.role === 'gov';
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();

  const [reports, setReports] = useState<PublicReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [topBarH, setTopBarH] = useState(0);
  const [sheetH, setSheetH] = useState(0);
  const reqId = useRef(0);
  const mapRef = useRef<ChicagoMapHandle>(null);
  const region = useRef<Region>(CHICAGO_REGION);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const list = await api.listReports();
      if (id === reqId.current) setReports(list);
    } catch (e) {
      if (id === reqId.current) setError(errorMessage(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const byVotes = useMemo(() => (reports ? [...reports].sort((a, b) => b.votes - a.votes) : []), [reports]);

  const onLogout = () => {
    logout();
    router.replace('/');
  };

  const onBackToList = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/gov');
  };

  const zoom = (factor: number) => {
    const r = region.current;
    const latitudeDelta = Math.min(MAX_DELTA, Math.max(MIN_DELTA, r.latitudeDelta * factor));
    const longitudeDelta = Math.min(MAX_DELTA, Math.max(MIN_DELTA, r.longitudeDelta * factor));
    const next = clampToChicago({ ...r, latitudeDelta, longitudeDelta });
    region.current = next;
    mapRef.current?.animateToRegion(next, 250);
  };

  const who = !user ? 'Not logged in' : user.role === 'guest' ? 'Guest' : user.name;
  const count = reports?.length ?? 0;
  const title = count === 1 ? '1 problem reported' : `${count} problems reported`;
  const refreshing = loading && reports !== null;

  // ---- Sheet content ----
  let sheetBody: React.ReactNode;
  if (reports === null && error) {
    sheetBody = (
      <View style={styles.group}>
        <T variant="title2">Could not load problems</T>
        <Notice tone="error" text={error} />
        <BigButton label="Try again" icon="refresh" variant="secondary" onPress={load} />
      </View>
    );
  } else if (reports === null) {
    sheetBody = (
      <View style={styles.loadingRow} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.ink} />
        <T variant="lead">Loading problems near you…</T>
      </View>
    );
  } else {
    sheetBody = (
      <>
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <T variant="title3" accessibilityLiveRegion="polite">
              {title}
            </T>
            {refreshing ? (
              <View style={styles.updating} accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color={colors.ink3} />
                <T variant="caption">Updating…</T>
              </View>
            ) : count === 0 ? (
              <T variant="caption">Nothing reported yet. Be the first.</T>
            ) : null}
          </View>
          {count > 0 ? (
            <BigButton
              label={expanded ? 'Show map' : 'Show list'}
              icon={expanded ? 'map-outline' : 'format-list-bulleted'}
              variant="secondary"
              onPress={() => setExpanded((x) => !x)}
              accessibilityHint={expanded ? 'Makes the map bigger again' : 'Shows every problem as a list'}
              style={styles.toggle}
            />
          ) : null}
        </View>

        {error ? <Notice tone="error" text={`Could not update the map. ${error}`} /> : null}
        {error ? <BigButton label="Try again" icon="refresh" variant="quiet" onPress={load} /> : null}

        {!expanded ? <MapLegend /> : <T variant="caption">Most up votes first.</T>}

        {expanded ? (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {byVotes.map((r, i) => (
              <React.Fragment key={r.id}>
                {i > 0 ? <RowDivider /> : null}
                <ReportRow report={r} onPress={() => router.push(`/report/${r.id}`)} />
              </React.Fragment>
            ))}
          </ScrollView>
        ) : null}
      </>
    );
  }

  const topBarHeight = topBarH || insets.top + spacing.sm + MIN_TOUCH;

  return (
    <View style={styles.root}>
      <ChicagoMap
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={CHICAGO_REGION}
        // Keep the city framed in the part of the map not covered by the top bar and sheet.
        mapPadding={{ top: topBarH, right: 0, bottom: sheetH, left: 0 }}
        onRegionChangeComplete={(r: Region) => {
          region.current = r;
        }}
        showsPointsOfInterests={false}
        rotateEnabled={false}
        pitchEnabled={false}
        accessibilityLabel={`Map of reported problems in Chicago. ${count} problems shown.`}
      >
        {(reports ?? []).map((r) => {
          const step = MILESTONES.indexOf(r.milestone) + 1;
          return (
            <Marker
              key={`${r.id}-${r.milestone}`}
              identifier={r.id}
              coordinate={{ latitude: r.location.lat, longitude: r.location.lng }}
              tracksViewChanges={false}
              onPress={() => router.push(`/report/${r.id}`)}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`${CATEGORY_LABELS[r.category]}, step ${step} of 5: ${MILESTONE_LABELS[r.milestone]}`}
              accessibilityHint="Opens the problem details"
            >
              <Pin milestone={r.milestone} />
            </Marker>
          );
        })}
      </ChicagoMap>

      {/* Floating top bar */}
      <View
        style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}
        pointerEvents="box-none"
        onLayout={(e) => setTopBarH(e.nativeEvent.layout.height)}
      >
        {isGov ? (
          <MapPill icon="chevron-left" label="Back to list" onPress={onBackToList} hint="Goes back to the list of problems" />
        ) : (
          <MapPill label={who} leading={<Star size={18} />} />
        )}
        <View style={styles.noShrink}>
          <MapPill icon="logout" label="Log out" onPress={onLogout} />
        </View>
      </View>

      {/* Zoom controls */}
      {!expanded ? (
        <View style={[styles.zoom, { top: topBarHeight + spacing.md }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
            onPress={() => zoom(0.5)}
            style={({ pressed }) => [styles.zoomBtn, pressed && { backgroundColor: colors.sunken }]}
          >
            <MaterialCommunityIcons name="plus" size={24} color={colors.ink} />
            <T variant="bodyStrong">Zoom in</T>
          </Pressable>
          <View style={styles.zoomDivider} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
            onPress={() => zoom(2)}
            style={({ pressed }) => [styles.zoomBtn, pressed && { backgroundColor: colors.sunken }]}
          >
            <MaterialCommunityIcons name="minus" size={24} color={colors.ink} />
            <T variant="bodyStrong">Zoom out</T>
          </Pressable>
        </View>
      ) : null}

      {/* Bottom sheet (button-driven, no drag gesture) */}
      <View
        onLayout={(e) => {
          if (!expanded) setSheetH(e.nativeEvent.layout.height);
        }}
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, spacing.md) },
          expanded && { height: Math.round(winH * 0.75) },
        ]}
      >
        <View style={[styles.sheetBody, expanded && { flex: 1 }]}>{sheetBody}</View>
        {isGuest ? (
          <View style={styles.guestHint}>
            <MaterialCommunityIcons name="arrow-up-bold-outline" size={22} color={colors.ink2} />
            <T variant="caption" style={{ flex: 1, color: colors.ink2 }}>
              Tap a problem to vote it up. To report a new one, log in as a resident.
            </T>
          </View>
        ) : canReport ? (
          <BigButton
            label="Report a problem"
            icon="camera-plus-outline"
            size="large"
            onPress={() => router.push('/create/photo')}
            accessibilityHint="Take a photo and tell the city about a problem"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  guestHint: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start', paddingTop: spacing.xs },
  root: { flex: 1, backgroundColor: colors.sunken },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  pill: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: spacing.md + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    flexShrink: 1,
    ...elevation.raised,
  },
  noShrink: { flexShrink: 0 },
  zoom: {
    position: 'absolute',
    right: spacing.md,
    borderRadius: radius.control,
    backgroundColor: colors.canvas,
    overflow: 'hidden',
    ...elevation.raised,
  },
  zoomBtn: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
  },
  zoomDivider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.line, marginHorizontal: spacing.sm },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md + 4,
    gap: spacing.md,
    ...elevation.floating,
  },
  sheetBody: { gap: spacing.md, paddingBottom: spacing.xxs },
  headerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.sm, rowGap: spacing.xs },
  titleBlock: { gap: 2, flexGrow: 1, flexShrink: 1, flexBasis: 160 },
  toggle: { paddingHorizontal: spacing.md, flexGrow: 0 },
  updating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 24 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: MIN_TOUCH },
  group: { gap: spacing.sm },
  list: { flex: 1, marginHorizontal: -spacing.lg },
  listContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
});
