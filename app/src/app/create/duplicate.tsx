import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ReportPhoto } from '../../components/ReportPhoto';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError, api } from '../../api';
import { BigButton } from '../../components/BigButton';
import { MilestoneBadge } from '../../components/MilestoneBadge';
import { Screen } from '../../components/Screen';
import { Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { MissingDraft } from '../../create/MissingDraft';
import { createFromDraft, goToDone } from '../../create/submit';
import { useCreateFlow } from '../../createFlow';
import { useSession } from '../../session';
import { colors, radius, spacing } from '../../theme';

export default function DuplicateScreen() {
  const { draft, reset } = useCreateFlow();
  const { canVote, isGuest, rememberGuestVote } = useSession();
  const [busy, setBusy] = useState<'same' | 'different' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const existing = draft.check?.duplicate?.report;
  if (!existing) return <MissingDraft />;

  async function same() {
    if (!existing) return;
    if (!canVote) {
      // Only city staff cannot vote; we still don't create a second report for the same problem.
      goToDone('same');
      return;
    }
    setError(null);
    setBusy('same');
    try {
      const updated = await api.upvote(existing.id);
      if (isGuest) rememberGuestVote(existing.id);
      goToDone('voted', updated);
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409) {
        if (isGuest) rememberGuestVote(existing.id);
        goToDone('voted', existing); // already voted: treat as success
      } else {
        setError(e?.message ?? 'We could not add your vote. Please try again.');
      }
    } finally {
      setBusy(null);
    }
  }

  async function different() {
    setError(null);
    setBusy('different');
    try {
      const report = await createFromDraft(draft);
      goToDone('created', report);
    } catch (e: any) {
      setError(e?.message ?? 'We could not send your report. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  function cancel() {
    reset();
    router.dismissTo('/map');
  }

  const votesText = `${existing.votes} ${existing.votes === 1 ? 'vote' : 'votes'}`;

  return (
    <Screen
      back={!busy}
      right={<BigButton variant="plain" label="Cancel report" onPress={cancel} disabled={!!busy} />}
      title="Is this the same problem?"
      subtitle="Someone already reported a problem close by. Compare the photos."
      footer={
        <>
          {error ? <Notice tone="error" text={error} /> : null}
          <BigButton
            size="large"
            icon="thumb-up-outline"
            label={canVote ? 'Yes, add my vote' : 'Yes, it’s the same'}
            loading={busy === 'same'}
            loadingLabel="Adding your vote…"
            disabled={!!busy}
            onPress={same}
          />
          <BigButton
            variant="secondary"
            icon="close"
            label="No, it’s different"
            loading={busy === 'different'}
            loadingLabel="Sending…"
            disabled={!!busy}
            onPress={different}
          />
        </>
      }
    >
      <View style={styles.group} accessible accessibilityLabel={`Already reported. ${existing.address}. ${votesText}.`}>
        <T variant="overline">ALREADY REPORTED</T>
        <ReportPhoto url={existing.photoUrl} category={existing.category} style={styles.photo} />
        <T variant="title3">{existing.address}</T>
        <View style={styles.metaRow}>
          <MilestoneBadge milestone={existing.milestone} />
          <T variant="body" style={styles.votes}>
            {votesText}
          </T>
        </View>
      </View>

      <View style={styles.group} accessible accessibilityLabel="Your photo">
        <T variant="overline">YOUR PHOTO</T>
        {draft.photoUri ? (
          <Image source={{ uri: draft.photoUri }} style={styles.photo} contentFit="cover" />
        ) : (
          <View style={styles.photo} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card, backgroundColor: colors.sunken },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  votes: { color: colors.ink2 },
});
