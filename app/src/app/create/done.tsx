import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BigButton } from '../../components/BigButton';
import { Screen } from '../../components/Screen';
import { T } from '../../components/T';
import { MissingDraft } from '../../create/MissingDraft';
import { useCreateFlow } from '../../createFlow';
import { useSession } from '../../session';
import { colors, radius, spacing } from '../../theme';

export default function DoneScreen() {
  const { mode, id, votes } = useLocalSearchParams<{ mode?: string; id?: string; votes?: string }>();
  const { reset } = useCreateFlow();
  const { isGuest } = useSession();

  if (mode !== 'created' && mode !== 'voted' && mode !== 'same') {
    return <MissingDraft message="There is nothing to show here. Your report may not have been sent." />;
  }

  let title: string;
  const lines: string[] = [];
  if (mode === 'voted') {
    title = 'Vote added';
    const n = Number(votes);
    if (votes && Number.isFinite(n)) lines.push(`This problem now has ${n} ${n === 1 ? 'vote' : 'votes'}.`);
    lines.push('More votes help the city see what matters most.');
  } else if (mode === 'same') {
    title = 'Already reported';
    lines.push('The city already knows about this problem, so we did not send a second report.');
  } else {
    title = 'Report sent';
    lines.push('Neighbors can now vote it up.');
  }
  if (isGuest) lines.push('You reported as a guest. We saved nothing about you, so we can’t send you updates.');

  function backToMap() {
    reset();
    // Pops back to /map if it's in the stack, otherwise replaces this screen with /map.
    router.dismissTo('/map');
  }

  function seeReport() {
    if (!id) return;
    reset();
    router.dismissTo('/map');
    router.push({ pathname: '/report/[id]', params: { id } });
  }

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <>
          <BigButton size="large" icon="map-outline" label="Back to map" onPress={backToMap} />
          {id ? <BigButton variant="secondary" icon="file-document-outline" label="See the report" onPress={seeReport} /> : null}
        </>
      }
    >
      <View style={styles.moment} accessibilityLiveRegion="polite">
        <View style={styles.circle}>
          <MaterialCommunityIcons name="check" size={56} color={colors.success} />
        </View>
        <T variant="title1" style={styles.center}>
          {title}
        </T>
        <View style={styles.lines}>
          {lines.map((l) => (
            <T key={l} variant="lead" style={styles.center}>
              {l}
            </T>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center' },
  moment: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  circle: {
    width: 104,
    height: 104,
    borderRadius: radius.pill,
    backgroundColor: colors.successTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  lines: { gap: spacing.xs, maxWidth: 340 },
  center: { textAlign: 'center' },
});
