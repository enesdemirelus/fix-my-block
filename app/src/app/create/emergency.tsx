import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BigButton, type IconName } from '../../components/BigButton';
import { T } from '../../components/T';
import { config } from '../../config';
import { MissingDraft } from '../../create/MissingDraft';
import { photoStepDone, useCreateFlow } from '../../createFlow';
import { MIN_TOUCH, colors, radius, spacing } from '../../theme';

const WHITE = colors.inverse;
const NUMBER = config.emergencyNumber;

/** White-outline button for use on the red screen. Label and accessibilityLabel are always the same text. */
function OutlineOnRed({
  label,
  icon,
  onPress,
  busy,
  disabled,
  hint,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.outline, pressed && styles.outlinePressed]}
    >
      {busy ? <ActivityIndicator color={WHITE} /> : <MaterialCommunityIcons name={icon} size={24} color={WHITE} />}
      <T variant="label" style={styles.white}>
        {label}
      </T>
    </Pressable>
  );
}

export default function EmergencyScreen() {
  const { draft } = useCreateFlow();
  // A report flagged as a possible emergency is NEVER added to the public map,
  // even if the person says it is not an emergency. They go to a safety screen instead.
  const run = () => router.replace('/create/safety');
  const busy = false;
  const error: string | null = null;
  // Safety first: if the check flagged danger, ALWAYS show this screen, even if
  // the rest of the draft is incomplete (e.g. a report sent without a photo).
  const ready =
    !!draft.check?.emergency?.is_emergency ||
    (!!draft.location && !!draft.category && (photoStepDone(draft) || !!draft.check?.photoToken));
  const demo = config.emergencyDemoMode;

  const [seconds, setSeconds] = useState(config.emergencyCountdownSeconds);
  // The timer only exists in demo mode. It never dials: it only opens the practice (simulated) call screen.
  const [timerOn, setTimerOn] = useState(demo && ready);
  const [called, setCalled] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setTimerOn(false);
  }, []);

  // Start the countdown (demo mode only). Always cleared on unmount.
  useEffect(() => {
    if (!timerOn || timer.current) return;
    AccessibilityInfo.announceForAccessibility(
      `This may be an emergency. Call ${NUMBER} now. Demo: a practice call screen opens in ${config.emergencyCountdownSeconds} seconds. No real call is made.`,
    );
    timer.current = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
  }, [timerOn]);

  useEffect(() => {
    if (!timerOn) return;
    if (seconds === 3) {
      AccessibilityInfo.announceForAccessibility('Practice call screen opens in 3 seconds. Press Stop timer to stay here.');
    }
    if (seconds === 0) {
      stopTimer();
      router.replace('/create/simulated-call');
    }
  }, [seconds, timerOn, stopTimer]);

  if (!ready) return <MissingDraft />;

  async function call911() {
    stopTimer();
    setCallError(null);
    setCalled(true);
    try {
      // Only opens the phone app with the number filled in; the person places the call.
      await Linking.openURL('tel:' + NUMBER);
    } catch {
      setCallError(`We could not open your phone app. Please dial ${NUMBER} yourself.`);
    }
  }

  function continueReport() {
    stopTimer();
    run();
  }

  const reason = draft.check?.emergency?.reason?.trim();
  const continueLabel = busy
    ? 'Sending your report…'
    : error
      ? 'Try sending again'
      : called
        ? 'Close'
        : 'Not an emergency';

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.message}>
          <MaterialCommunityIcons name="alert-octagon-outline" size={48} color={WHITE} />
          <T variant="display" style={styles.white}>
            This may be an emergency.
          </T>
          <T variant="title1" style={styles.white} accessibilityRole="text">
            Call {NUMBER} now.
          </T>
          {reason ? (
            <T variant="lead" style={styles.white}>
              {reason}
            </T>
          ) : null}
        </View>

        <View style={styles.actions}>
          <BigButton
            variant="onDark"
            size="huge"
            textColor={colors.danger}
            icon="phone-outline"
            label={`Call ${NUMBER}`}
            accessibilityHint="Opens your phone app with the number filled in"
            onPress={call911}
            style={styles.callBtn}
          />
          {callError ? (
            <T variant="bodyStrong" style={styles.white} accessibilityLiveRegion="assertive">
              {callError}
            </T>
          ) : null}

          {timerOn ? (
            <View style={styles.timerBox}>
              <T variant="bodyStrong" style={styles.white}>
                Demo: a practice call screen opens in {seconds} s. No real call is made.
              </T>
              <OutlineOnRed label="Stop timer" icon="timer-off-outline" onPress={stopTimer} />
            </View>
          ) : null}
        </View>

        <View style={styles.bottom}>
          {error ? (
            <T variant="bodyStrong" style={styles.white} accessibilityLiveRegion="assertive">
              {error}
            </T>
          ) : null}
          <OutlineOnRed
            label={continueLabel}
            icon={error ? 'refresh' : called ? 'arrow-right' : 'close'}
            busy={busy}
            hint="Stops the timer. This report will not be added to the map."
            onPress={continueReport}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.danger },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.xl, justifyContent: 'space-between' },
  message: { gap: spacing.sm, paddingTop: spacing.lg },
  white: { color: WHITE },
  actions: { gap: spacing.md },
  callBtn: { minHeight: 88, borderRadius: radius.card },
  timerBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.control,
    backgroundColor: colors.dangerDeep,
  },
  bottom: { gap: spacing.sm },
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
  outlinePressed: { backgroundColor: colors.dangerDeep },
});
