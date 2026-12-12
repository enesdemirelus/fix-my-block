import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BigButton } from '../../components/BigButton';
import { Screen } from '../../components/Screen';
import { Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { config } from '../../config';
import { useCreateFlow } from '../../createFlow';
import { colors, radius, spacing } from '../../theme';

const NUMBER = config.emergencyNumber;

/** Public help lines. Shown as text; nothing is ever dialed automatically. */
const HELP_LINES = [
  { name: 'Chicago non-emergency police', number: '311' },
  { name: 'National Sexual Assault Hotline (RAINN)', number: '800-656-4673' },
  { name: 'Illinois Domestic Violence Hotline', number: '877-863-6338' },
  { name: '988 Suicide & Crisis Lifeline', number: '988' },
];

/**
 * After a possible emergency. The report is NOT added to the public map (it may
 * describe a person in danger). The draft is erased here. 911 stays one tap away.
 */
export default function SafetyScreen() {
  const { reset } = useCreateFlow();
  const [callError, setCallError] = useState<string | null>(null);

  // Erase the report text and photo from the app. Nothing was sent to the map.
  useEffect(() => {
    reset();
  }, [reset]);

  async function call(number: string) {
    setCallError(null);
    try {
      // Only opens the phone app with the number filled in; the person places the call.
      await Linking.openURL('tel:' + number.replace(/[^0-9]/g, ''));
    } catch {
      setCallError(`We could not open your phone app. Please dial ${number} yourself.`);
    }
  }

  return (
    <Screen
      title="Not added to the map"
      subtitle="Reports that may be an emergency are never shown on the map. Your words and photo were erased from this phone."
      footer={
        <>
          <BigButton size="large" variant="danger" icon="phone" label={`Call ${NUMBER}`} onPress={() => call(NUMBER)} />
          <BigButton
            variant="plain"
            label="I’m safe — close"
            accessibilityHint="Goes back to the map. Nothing was reported."
            onPress={() => router.dismissTo('/map')}
          />
        </>
      }
    >
      <View style={styles.callout}>
        <MaterialCommunityIcons name="alert-circle-outline" size={28} color={colors.danger} />
        <T variant="bodyStrong" style={{ flex: 1 }}>
          If you or someone near you is in danger right now, call {NUMBER}.
        </T>
      </View>

      <View style={styles.group}>
        <T variant="title3">Other help</T>
        {HELP_LINES.map((h) => (
          <View key={h.number} style={styles.line}>
            <View style={{ flex: 1 }}>
              <T variant="body">{h.name}</T>
              <T variant="bodyStrong">{h.number}</T>
            </View>
            <BigButton variant="secondary" icon="phone-outline" label="Call" onPress={() => call(h.number)} accessibilityHint={`Opens your phone app with ${h.number} filled in`} />
          </View>
        ))}
      </View>

      {callError ? <Notice tone="error" text={callError} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  callout: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.danger,
  },
  group: { gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
