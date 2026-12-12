import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError, api } from '../api';
import { useSession } from '../session';
import { MIN_TOUCH, colors, fonts, radius, spacing, type } from '../theme';
import type { PublicReport, VoteDirection } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { Notice } from './StateViews';
import { T } from './T';

/**
 * Up / down voting for one report.
 *  - Up: "This needs fixing." One tap.
 *  - Down: asks first ("Vote this down?") because it pushes a report down the city's list.
 *  - One vote per person; tapping the other button switches.
 *  - City staff see the counts only.
 */
export function VoteControl({ report, onChange }: { report: PublicReport; onChange: (r: PublicReport) => void }) {
  const { user, isGuest, canVote, canDownvote, myVote, rememberGuestVote } = useSession();
  const [busy, setBusy] = useState<VoteDirection | null>(null);
  const [confirmDown, setConfirmDown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = myVote(report);

  async function send(direction: VoteDirection) {
    setError(null);
    setBusy(direction);
    try {
      const updated = await api.vote(report.id, direction, isGuest ? mine : undefined);
      if (isGuest) rememberGuestVote(report.id, direction);
      onChange({ ...updated, myVote: isGuest ? direction : updated.myVote, hasVoted: direction === 'up' });
      setConfirmDown(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        if (isGuest) rememberGuestVote(report.id, direction);
        onChange({ ...report, myVote: direction, hasVoted: direction === 'up' });
        setConfirmDown(false);
      } else {
        setError(e instanceof Error ? e.message : 'Your vote did not go through. Please try again.');
        setConfirmDown(false);
      }
    } finally {
      setBusy(null);
    }
  }

  if (!canVote) {
    return (
      <View style={styles.wrap}>
        <Counts report={report} />
        <View style={styles.noteRow}>
          <MaterialCommunityIcons name="information-outline" size={22} color={colors.ink2} />
          <T variant="caption" style={{ flex: 1, color: colors.ink2 }}>
            {user?.role === 'gov' ? 'Residents and guests vote. City staff cannot vote.' : 'Log in to vote.'}
          </T>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <VoteButton
          direction="up"
          count={report.votes}
          selected={mine === 'up'}
          busy={busy === 'up'}
          disabled={!!busy}
          onPress={() => send('up')}
        />
        {canDownvote ? (
        <VoteButton
          direction="down"
          count={report.downvotes ?? 0}
          selected={mine === 'down'}
          busy={busy === 'down'}
          disabled={!!busy}
          onPress={() => setConfirmDown(true)}
        />
        ) : null}
      </View>
      {mine ? (
        <T variant="caption" style={{ color: colors.ink2 }}>
          {mine === 'up' ? 'You voted this up.' : 'You voted this down.'}
          {canDownvote ? ' Tap the other button to change your vote.' : ''}
        </T>
      ) : isGuest ? (
        <T variant="caption" style={{ color: colors.ink2 }}>
          Guests can vote up. Log in as a resident to vote down or report.
        </T>
      ) : null}
      {error ? <Notice tone="error" text={error} /> : null}

      <ConfirmDialog
        visible={confirmDown}
        icon="arrow-down-bold-outline"
        title="Vote this down?"
        body="A down vote moves this problem lower on the city’s list. Only vote down if:"
        points={['It is not a real problem,', 'It is already fixed, or', 'It was reported by mistake.']}
        confirmLabel="Yes, vote down"
        confirmIcon="arrow-down-bold-outline"
        cancelLabel="Cancel"
        busy={busy === 'down'}
        onConfirm={() => send('down')}
        onCancel={() => setConfirmDown(false)}
      />
    </View>
  );
}

function VoteButton({
  direction,
  count,
  selected,
  busy,
  disabled,
  onPress,
}: {
  direction: VoteDirection;
  count: number;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const up = direction === 'up';
  const word = up ? 'Upvote' : 'Downvote';
  const selColor = up ? colors.ink : colors.danger;
  const fg = selected ? colors.inverse : colors.ink;
  const icon = up ? (selected ? 'arrow-up-bold' : 'arrow-up-bold-outline') : selected ? 'arrow-down-bold' : 'arrow-down-bold-outline';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${word}. ${count} ${up ? 'up' : 'down'} votes.${selected ? ' Your vote.' : ''}`}
      accessibilityState={{ selected, disabled: disabled || selected, busy }}
      disabled={disabled || selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        selected
          ? { backgroundColor: selColor, borderColor: selColor, boxShadow: `0 3px 0 ${up ? '#000' : colors.dangerDeep}` }
          : { backgroundColor: colors.canvas, borderColor: colors.ink, boxShadow: `0 ${pressed ? 1 : 3}px 0 ${colors.ink}` },
        pressed && !selected ? { transform: [{ translateY: 2 }] } : null,
      ]}
    >
      <View style={styles.top}>
        {busy ? <ActivityIndicator color={fg} /> : <MaterialCommunityIcons name={icon} size={26} color={fg} />}
        <Text style={[styles.count, { color: fg }]}>{count}</Text>
      </View>
      <Text style={[type.label, { color: fg }]}>{selected ? (up ? 'Upvoted' : 'Downvoted') : word}</Text>
    </Pressable>
  );
}

function Counts({ report }: { report: PublicReport }) {
  return (
    <View style={styles.counts} accessible accessibilityLabel={`${report.votes} up votes, ${report.downvotes ?? 0} down votes`}>
      <MaterialCommunityIcons name="arrow-up-bold-outline" size={24} color={colors.ink} />
      <T variant="title3">{report.votes}</T>
      <T variant="caption">up</T>
      <View style={{ width: spacing.md }} />
      <MaterialCommunityIcons name="arrow-down-bold-outline" size={24} color={colors.ink} />
      <T variant="title3">{report.downvotes ?? 0}</T>
      <T variant="caption">down</T>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  btn: {
    flex: 1,
    minHeight: MIN_TOUCH + 20,
    borderRadius: radius.control,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  count: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noteRow: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
});
