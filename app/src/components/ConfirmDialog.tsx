import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../theme';
import { BigButton, type IconName } from './BigButton';
import { T } from './T';

interface Props {
  visible: boolean;
  title: string;
  body: string;
  /** Extra bullet lines, e.g. when to use this. */
  points?: string[];
  confirmLabel: string;
  confirmIcon?: IconName;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  icon?: IconName;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * "Are you sure?" sheet. Bottom-anchored card over a scrim.
 * Two big visible buttons; tapping the scrim also cancels (but Cancel is always visible too).
 */
export function ConfirmDialog({
  visible,
  title,
  body,
  points,
  confirmLabel,
  confirmIcon,
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon = 'alert-outline',
  busy,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close" accessibilityRole="button" />
        <SafeAreaView edges={['bottom']} style={styles.card} accessibilityViewIsModal>
          <View style={[styles.icon, { backgroundColor: tone === 'danger' ? '#FCE8EB' : colors.sunken }]}>
            <MaterialCommunityIcons name={icon} size={28} color={tone === 'danger' ? colors.danger : colors.ink} />
          </View>
          <T variant="title2">{title}</T>
          <T variant="body" style={{ color: colors.ink2 }}>
            {body}
          </T>
          {points?.length ? (
            <View style={styles.points}>
              {points.map((p) => (
                <View key={p} style={styles.point}>
                  <MaterialCommunityIcons name="circle-small" size={24} color={colors.ink2} />
                  <T variant="body" style={{ flex: 1 }}>
                    {p}
                  </T>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.actions}>
            <BigButton
              size="large"
              variant={tone === 'danger' ? 'danger' : 'primary'}
              icon={confirmIcon}
              label={confirmLabel}
              loading={busy}
              loadingLabel="Saving…"
              onPress={onConfirm}
            />
            <BigButton variant="secondary" label={cancelLabel} onPress={onCancel} disabled={busy} />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  card: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  points: { gap: 2 },
  point: { flexDirection: 'row', alignItems: 'flex-start' },
  actions: { gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.md },
});
