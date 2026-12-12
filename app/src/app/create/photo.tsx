import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { BigButton, type IconName } from '../../components/BigButton';
import { Screen } from '../../components/Screen';
import { Notice } from '../../components/StateViews';
import { T } from '../../components/T';
import { useCreateFlow } from '../../createFlow';
import { MIN_TOUCH, colors, radius, spacing } from '../../theme';

const MAX_WIDTH = 1024;

type Source = 'camera' | 'library';

/** Resize to max 1024px wide, JPEG ~0.5, with base64. */
async function prepare(uri: string): Promise<{ uri: string; base64: string }> {
  const ctx = ImageManipulator.manipulate(uri);
  try {
    let ref = await ctx.renderAsync();
    if (ref.width > MAX_WIDTH) {
      ctx.resize({ width: MAX_WIDTH });
      ref = await ctx.renderAsync();
    }
    const out = await ref.saveAsync({ compress: 0.5, format: SaveFormat.JPEG, base64: true });
    if (!out.base64) throw new Error('no base64');
    return { uri: out.uri, base64: out.base64 };
  } finally {
    ctx.release();
  }
}

/** Full-width list row: icon, two lines of text, chevron. */
function OptionRow({
  icon,
  title,
  detail,
  onPress,
  busy,
  disabled,
}: {
  icon: IconName;
  title: string;
  detail: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
    >
      <MaterialCommunityIcons name={icon} size={28} color={colors.ink} />
      <View style={styles.optionText}>
        <T variant="bodyStrong">{title}</T>
        <T variant="caption">{detail}</T>
      </View>
      {busy ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <MaterialCommunityIcons name="chevron-right" size={26} color={colors.ink3} />
      )}
    </Pressable>
  );
}

export default function PhotoStep() {
  const { draft, update, reset } = useCreateFlow();
  const [busy, setBusy] = useState<Source | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only show a preview for a photo picked on THIS visit, so an old draft photo never flashes.
  const [pickedHere, setPickedHere] = useState(false);

  // Fresh start every time this step opens from the map.
  useEffect(() => {
    reset();
  }, [reset]);

  async function pick(source: Source) {
    setError(null);
    setBusy(source);
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setError('The camera is off for this app. Turn it on in Settings, or choose a photo instead.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError('Photos are off for this app. Turn them on in Settings, or take a photo instead.');
          return;
        }
      }

      let result: ImagePicker.ImagePickerResult;
      try {
        const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
        result =
          source === 'camera'
            ? await ImagePicker.launchCameraAsync(opts)
            : await ImagePicker.launchImageLibraryAsync(opts);
      } catch {
        setError(
          source === 'camera'
            ? 'The camera did not open. Choose a photo instead.'
            : 'Your photos did not open. Please try again.',
        );
        return;
      }
      if (result.canceled || !result.assets?.length) return;

      setPreparing(true);
      try {
        const img = await prepare(result.assets[0].uri);
        update({ photoUri: img.uri, photoBase64: img.base64, noPhoto: false });
        setPickedHere(true);
      } catch {
        setError('We could not use this photo. Please try a different one.');
      } finally {
        setPreparing(false);
      }
    } finally {
      setBusy(null);
    }
  }

  const hasPhoto = pickedHere && !!draft.photoUri && !!draft.photoBase64;

  if (hasPhoto) {
    return (
      <Screen
        back
        step={{ current: 1, total: 3 }}
        overline="Step 1 of 3"
        title="Take a photo of the problem"
        subtitle="Check that the problem is easy to see."
        footer={
          <BigButton
            size="large"
            icon="arrow-right"
            iconRight
            label="Next"
            disabled={preparing}
            onPress={() => router.push('/create/location')}
          />
        }
      >
        <View>
          {preparing ? (
            <View style={[styles.preview, styles.preparing]} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.ink} />
              <T variant="bodyStrong">Getting your photo ready…</T>
            </View>
          ) : (
            <Image
              source={{ uri: draft.photoUri }}
              style={styles.preview}
              contentFit="cover"
              accessible
              accessibilityLabel="Your photo of the problem"
            />
          )}
        </View>
        {error ? <Notice tone="error" text={error} /> : null}
        <BigButton
          variant="secondary"
          icon="image-multiple-outline"
          label="Choose a different photo"
          loading={busy === 'library' && !preparing}
          loadingLabel="Opening your photos…"
          disabled={!!busy}
          onPress={() => pick('library')}
        />
      </Screen>
    );
  }

  return (
    <Screen
      back
      step={{ current: 1, total: 3 }}
      overline="Step 1 of 3"
      title="Take a photo of the problem"
      subtitle="A clear photo helps the city find it fast."
    >
      {preparing ? (
        <View style={styles.readyRow} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.ink} />
          <T variant="bodyStrong">Getting your photo ready…</T>
        </View>
      ) : null}

      <View style={styles.options}>
        <OptionRow
          icon="camera-outline"
          title="Take a photo"
          detail="Use your camera"
          busy={busy === 'camera'}
          disabled={!!busy}
          onPress={() => pick('camera')}
        />
        <OptionRow
          icon="image-outline"
          title="Choose a photo"
          detail="From your photo library"
          busy={busy === 'library'}
          disabled={!!busy}
          onPress={() => pick('library')}
        />
      </View>

      {error ? <Notice tone="error" text={error} /> : null}

      <BigButton
        variant="plain"
        label="Report without a photo"
        disabled={!!busy || preparing}
        accessibilityHint="Skips the photo. You will describe the problem in words instead."
        onPress={() => {
          update({ noPhoto: true, photoUri: undefined, photoBase64: undefined });
          router.push('/create/location');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.sm, paddingTop: spacing.xs },
  option: {
    minHeight: MIN_TOUCH + 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  optionPressed: { backgroundColor: colors.sunken },
  optionText: { flex: 1, gap: 2 },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card, backgroundColor: colors.sunken },
  preparing: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
