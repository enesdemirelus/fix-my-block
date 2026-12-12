import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { BigButton } from '../components/BigButton';
import { Star } from '../components/Brand';
import { Notice } from '../components/StateViews';
import { T } from '../components/T';
import { useSession } from '../session';
import { colors, spacing } from '../theme';
import type { Role } from '../types';

/** The Chicago flag as a band: sky stripe, four red stars, sky stripe. Decorative. */
function FlagBand() {
  return (
    <View style={styles.flag} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.flagStripe} />
      <View style={styles.stars}>
        <Star size={30} />
        <Star size={30} />
        <Star size={30} />
        <Star size={30} />
      </View>
      <View style={styles.flagStripe} />
    </View>
  );
}

export default function LoginScreen() {
  const { setUser } = useSession();
  const [busy, setBusy] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(role: Role) {
    setError(null);
    setBusy(role);
    try {
      const user = await api.login(role);
      setUser(user);
      router.replace(role === 'gov' ? '/gov' : '/map');
    } catch (e: any) {
      setError(e?.message ?? 'Could not log in. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <FlagBand />
          <View style={styles.titles}>
            <T variant="display">Fix My Block</T>
            <T variant="title3" accessibilityRole="none" style={styles.slogan}>
              Let’s be the city that works.
            </T>
            <T variant="lead">Snap a problem on your block. Neighbors vote it up, and the city sees what to fix first.</T>
          </View>
        </View>

        <View style={styles.actions}>
          <BigButton
            size="large"
            icon="home-city-outline"
            label="Log in as resident"
            onPress={() => choose('resident')}
            loading={busy === 'resident'}
            loadingLabel="Logging in…"
            disabled={!!busy}
          />
          <BigButton
            size="large"
            variant="secondary"
            icon="incognito"
            label="Continue as guest"
            accessibilityHint="Report and vote without an account. Nothing about you is saved."
            onPress={() => choose('guest')}
            disabled={!!busy}
          />
          <View style={styles.guestNote}>
            <MaterialCommunityIcons name="shield-check-outline" size={22} color={colors.ink2} />
            <T variant="caption" style={{ flex: 1, color: colors.ink2 }}>
              Guests can look around and vote problems up. To report a problem, log in as a resident. We save nothing about guests.
            </T>
          </View>
          {error ? <Notice tone="error" text={error} /> : null}

          <View style={styles.divider} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.rule} />
            <T variant="overline">FOR CITY STAFF</T>
            <View style={styles.rule} />
          </View>
          <BigButton
            size="large"
            variant="secondary"
            icon="office-building-outline"
            label="Log in as government worker"
            onPress={() => choose('gov')}
            loading={busy === 'gov'}
            loadingLabel="Logging in…"
            disabled={!!busy}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.xl,
    justifyContent: 'space-between',
  },
  hero: { gap: spacing.xl, paddingTop: spacing.lg },
  flag: { gap: spacing.sm },
  flagStripe: { height: 14, borderRadius: 3, backgroundColor: colors.sky },
  stars: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: spacing.md },
  titles: { gap: spacing.xs },
  slogan: { color: colors.ink, marginTop: spacing.xxs },
  actions: { gap: spacing.sm },
  guestNote: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start', paddingBottom: spacing.sm },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  rule: { flex: 1, height: 2, backgroundColor: colors.line },
});
