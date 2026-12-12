import { router } from 'expo-router';
import React from 'react';
import { BigButton } from '../components/BigButton';
import { Screen } from '../components/Screen';
import { T } from '../components/T';
import { useCreateFlow } from '../createFlow';
import { useSession } from '../session';
import { colors, spacing } from '../theme';

/**
 * Shown when a step's draft data is missing (e.g. the app reloaded mid-flow).
 * "Start over" always works: it clears the draft and goes to step 1, or to the
 * login screen if the session was lost too (the session lives in memory only).
 */
export function MissingDraft({ message = 'Your report was not saved. This can happen if the app was closed or reloaded.' }: { message?: string }) {
  const { reset } = useCreateFlow();
  const { user } = useSession();

  function startOver() {
    reset();
    if (!user) {
      router.replace('/');
      return;
    }
    // Pops back to step 1 if it is in the stack, otherwise replaces this screen with it.
    router.dismissTo('/create/photo');
  }

  return (
    <Screen
      title="Let’s start again"
      contentStyle={{ paddingTop: spacing.xl }}
      footer={<BigButton size="large" icon="camera-outline" label="Start over" onPress={startOver} />}
    >
      <T variant="lead" style={{ color: colors.ink2 }} accessibilityLiveRegion="polite">
        {message}
      </T>
    </Screen>
  );
}
