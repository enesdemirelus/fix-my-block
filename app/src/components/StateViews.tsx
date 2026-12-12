import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { BigButton } from './BigButton';
import { T } from './T';

/** Full-area loading state with plain-language message. */
export function LoadingView({ message = 'Loading…' }: { message?: string }) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.ink} />
      <T variant="lead" style={styles.center}>
        {message}
      </T>
    </View>
  );
}

/** Full-area error state: what happened in plain words + a visible retry. */
export function ErrorView({ message, onRetry, retryLabel = 'Try again' }: { message: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="assertive">
      <View style={styles.icon}>
        <MaterialCommunityIcons name="wifi-alert" size={32} color={colors.danger} />
      </View>
      <T variant="title3" style={styles.center}>
        Something went wrong
      </T>
      <T variant="body" style={[styles.center, { color: colors.ink2 }]}>
        {message}
      </T>
      {onRetry ? <BigButton label={retryLabel} icon="refresh" onPress={onRetry} style={{ alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

/** Inline notice banner (info / error / success), always with an icon AND text. */
export function Notice({ tone = 'info', text }: { tone?: 'info' | 'error' | 'success'; text: string }) {
  const map = {
    info: { bg: colors.sunken, fg: colors.ink, icon: 'information-outline' as const },
    error: { bg: '#FCE8EB', fg: colors.dangerDeep, icon: 'alert-circle-outline' as const },
    success: { bg: colors.successTint, fg: colors.success, icon: 'check-circle-outline' as const },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: map.bg }]} accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}>
      <MaterialCommunityIcons name={map.icon} size={24} color={map.fg} />
      <T variant="bodyStrong" style={{ color: map.fg, flex: 1 }}>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: colors.canvas },
  center: { textAlign: 'center' },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FCE8EB', alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', padding: spacing.md, borderRadius: 12 },
});
