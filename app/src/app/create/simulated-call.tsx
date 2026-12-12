import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BigButton } from '../../components/BigButton';
import { T } from '../../components/T';
import { config } from '../../config';
import { MissingDraft } from '../../create/MissingDraft';
import { photoStepDone, useCreateFlow } from '../../createFlow';
import { MIN_TOUCH, colors, radius, spacing } from '../../theme';

const WHITE = colors.inverse;
const NUMBER = config.emergencyNumber;

function mmss(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** Demo-only practice call screen. Never dials anything. Inert unless config.emergencyDemoMode. */
export default function SimulatedCallScreen() {
  if (!config.emergencyDemoMode) return <Redirect href="/create/emergency" />;
  return <PracticeCall />;
}

function PracticeCall() {
  const { draft } = useCreateFlow();
  // Never saves the report to the map: possible emergencies go to the safety screen.
  const run = () => router.replace('/create/safety');
  const busy = false;
  const error: string | null = null;
  // Safety first: if the check flagged danger, ALWAYS show this screen, even if
  // the rest of the draft is incomplete (e.g. a report sent without a photo).
  const ready =
    !!draft.check?.emergency?.is_emergency ||
    (!!draft.location && !!draft.category && (photoStepDone(draft) || !!draft.check?.photoToken));
  const [elapsed, setElapsed] = useState(0);
  const [ended, setEnded] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  useEffect(() => {
    if (ended || !ready) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [ended, ready]);

  if (!ready) return <MissingDraft />;

  function endPractice() {
    setEnded(true);
    run();
  }

  async function callForReal() {
    setEnded(true);
    setCallError(null);
    try {
      // Opens the phone app with the number filled in; the person places the call.
      await Linking.openURL('tel:' + NUMBER);
    } catch {
      setCallError(`We could not open your phone app. Please dial ${NUMBER} yourself.`);
    }
  }

  const endLabel = busy ? 'Sending your report…' : error ? 'Try sending again' : 'End practice call';

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner} accessible accessibilityRole="alert" accessibilityLabel={`Demo. ${NUMBER} call simulated. No real call was made.`}>
          <MaterialCommunityIcons name="alert-outline" size={28} color={colors.ink} />
          <View style={styles.bannerText}>
            <T variant="title3">DEMO — {NUMBER} call simulated.</T>
            <T variant="bodyStrong">No real call was made.</T>
          </View>
        </View>

        <View style={styles.middle}>
          <T variant="overline" style={styles.muted}>
            PRACTICE ONLY
          </T>
          <T variant="title1" style={styles.white}>
            Practice call to {NUMBER}
          </T>
          <T variant="lead" style={styles.muted}>
            In a real emergency you would now be talking to a {NUMBER} operator. Tell them what you see and where.
          </T>
          <T variant="title2" style={[styles.white, styles.timer]} accessibilityLabel={`Practice time ${mmss(elapsed)}`}>
            {ended ? 'Practice ended' : mmss(elapsed)}
          </T>
        </View>

        <View style={styles.actions}>
          <BigButton
            variant="onDark"
            textColor={colors.danger}
            icon="phone-outline"
            label={`Call ${NUMBER} for real`}
            accessibilityHint="Opens your phone app with the number filled in"
            onPress={callForReal}
            style={styles.callBtn}
          />
          {callError ? (
            <T variant="bodyStrong" style={styles.white} accessibilityLiveRegion="assertive">
              {callError}
            </T>
          ) : null}
          {error ? (
            <T variant="bodyStrong" style={styles.white} accessibilityLiveRegion="assertive">
              {error}
            </T>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={endLabel}
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={endPractice}
            style={({ pressed }) => [styles.outline, pressed && styles.outlinePressed]}
          >
            {busy ? (
              <ActivityIndicator color={WHITE} />
            ) : (
              <MaterialCommunityIcons name={error ? 'refresh' : 'stop-circle-outline'} size={24} color={WHITE} />
            )}
            <T variant="label" style={styles.white}>
              {endLabel}
            </T>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.xl, justifyContent: 'space-between' },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.control,
    backgroundColor: colors.warningTint,
  },
  bannerText: { flex: 1, gap: spacing.xxs },
  middle: { gap: spacing.sm },
  white: { color: WHITE },
  // Light gray on ink: ~11:1.
  muted: { color: colors.line },
  timer: { paddingTop: spacing.sm, fontVariant: ['tabular-nums'] },
  actions: { gap: spacing.sm },
  callBtn: { minHeight: 80, borderRadius: radius.card },
  outline: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: WHITE,
  },
  outlinePressed: { backgroundColor: colors.ink2 },
});
