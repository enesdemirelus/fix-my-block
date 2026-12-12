import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { api } from '../../api';
import { BigButton } from '../../components/BigButton';
import { Screen } from '../../components/Screen';
import { Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { MissingDraft } from '../../create/MissingDraft';
import { finishReport } from '../../create/submit';
import { photoStepDone, useCreateFlow } from '../../createFlow';
import { colors, radius, spacing } from '../../theme';
import type { CheckResponse } from '../../types';

type StepState = 'waiting' | 'active' | 'done';
/** checking = AI check running; sending = creating the report; error = create failed. */
type Phase = 'checking' | 'sending' | 'error';

function StepRow({ label, state }: { label: string; state: StepState }) {
  const status = state === 'done' ? 'done' : state === 'active' ? 'in progress' : 'waiting';
  return (
    <View style={styles.stepRow} accessible accessibilityLabel={`${label}: ${status}`}>
      <View style={styles.stepIcon}>
        {state === 'done' ? (
          <MaterialCommunityIcons name="check-circle" size={26} color={colors.success} />
        ) : state === 'active' ? (
          <ActivityIndicator color={colors.ink} />
        ) : (
          <MaterialCommunityIcons name="circle-outline" size={26} color={colors.lineStrong} />
        )}
      </View>
      <T variant={state === 'waiting' ? 'body' : 'bodyStrong'} style={[styles.stepLabel, state === 'waiting' && styles.waiting]}>
        {label}
      </T>
    </View>
  );
}

export default function CheckingStep() {
  const { draft, update, reset } = useCreateFlow();
  const [phase, setPhase] = useState<Phase>('checking');
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const cancelled = useRef(false);
  const checkRef = useRef<CheckResponse | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  // Keep the thumbnail even after Cancel clears the draft.
  const [thumb] = useState(draft.photoUri);

  const ready = photoStepDone(draft) && !!draft.location && !!draft.category;

  const finish = useCallback(async () => {
    if (cancelled.current) return;
    setError(null);
    setPhase('sending');
    try {
      await finishReport(draftRef.current, checkRef.current);
    } catch (e: any) {
      setError(e?.message ?? 'We could not send your report. Please try again.');
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    (async () => {
      const d = draftRef.current;
      // Never throws: on failure returns nulls so reporting continues.
      const check = await api.checkReport({
        photoBase64: d.noPhoto ? undefined : d.photoBase64,
        location: d.location!,
        address: d.address ?? '',
        category: d.category!,
        description: d.description?.trim() || undefined,
      });
      if (cancelled.current) return;
      checkRef.current = check;
      update({ check });
      if (check.emergency?.is_emergency) {
        router.replace('/create/emergency');
      } else {
        await finish();
      }
    })();
  }, [ready, update, finish]);

  function cancel() {
    cancelled.current = true;
    reset();
    router.dismissTo('/map');
  }

  if (!ready && !cancelled.current) return <MissingDraft />;

  const checkState: StepState = phase === 'checking' ? 'active' : 'done';
  const sendState: StepState = phase === 'checking' ? 'waiting' : phase === 'sending' ? 'active' : 'waiting';

  return (
    <Screen
      footer={
        <>
          {phase === 'error' ? <BigButton size="large" icon="refresh" label="Try again" onPress={finish} /> : null}
          <BigButton
            variant="secondary"
            icon="close"
            label="Cancel"
            // Once the report is being saved it cannot be taken back, so Cancel waits.
            disabled={phase === 'sending'}
            accessibilityHint="Stops and deletes this report. Nothing is sent."
            onPress={cancel}
          />
        </>
      }
    >
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.thumb} contentFit="cover" accessible accessibilityLabel="Your photo" />
      ) : null}
      <View style={styles.titleBlock}>
        <T variant="title1">Sending your report</T>
        <T variant="lead">This takes a few seconds.</T>
      </View>

      <View style={styles.steps} accessibilityLiveRegion="polite">
        {/* The same-problem check compares photos, so it does not run without one. */}
        {draft.noPhoto ? null : <StepRow label="Looking for the same problem nearby" state={checkState} />}
        <StepRow label="Checking for danger" state={checkState} />
        <StepRow label="Saving your report" state={sendState} />
      </View>

      {error ? <Notice tone="error" text={error} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 120, height: 120, borderRadius: radius.card, backgroundColor: colors.sunken, marginTop: spacing.lg },
  titleBlock: { gap: spacing.xs },
  steps: { gap: spacing.md, paddingTop: spacing.xs },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  stepIcon: { width: 28, alignItems: 'center' },
  stepLabel: { flex: 1 },
  waiting: { color: colors.ink3 },
});
