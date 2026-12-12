import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BigButton } from '../../components/BigButton';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Screen } from '../../components/Screen';
import { T } from '../../components/T';
import { MissingDraft } from '../../create/MissingDraft';
import { photoStepDone, useCreateFlow } from '../../createFlow';
import { MIN_TOUCH, colors, radius, spacing, type } from '../../theme';
import { CATEGORIES, CATEGORY_LABELS, type Category } from '../../types';

const TILE_BORDER = 2;
const TILE_BORDER_SELECTED = 3;
const TILE_PAD = spacing.sm;

function CategoryTile({ category, selected, onPress }: { category: Category; selected: boolean; onPress: () => void }) {
  const label = CATEGORY_LABELS[category];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        selected ? styles.tileSelected : null,
        pressed && !selected ? styles.tilePressed : null,
      ]}
    >
      <CategoryIcon category={category} size={28} color={colors.ink} />
      <View style={styles.tileLabelRow}>
        <T variant="bodyStrong" style={styles.tileLabel}>
          {label}
        </T>
        {selected ? <MaterialCommunityIcons name="check-circle" size={24} color={colors.ink} /> : null}
      </View>
    </Pressable>
  );
}

export default function DetailsStep() {
  const { draft, update } = useCreateFlow();
  const [focused, setFocused] = useState(false);

  if (!photoStepDone(draft) || !draft.location) return <MissingDraft />;

  // Without a photo, the words are the only way the city can tell what is wrong.
  const wordsRequired = !!draft.noPhoto;
  const hasWords = !!draft.description?.trim();
  const missing = !draft.category
    ? 'Choose a type to send your report.'
    : wordsRequired && !hasWords
      ? 'You did not add a photo, so please describe the problem.'
      : null;
  const descLabel = wordsRequired ? 'Describe the problem' : 'Add a few words (optional)';

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        back
        step={{ current: 3, total: 3 }}
        overline="Step 3 of 3"
        title="What is it?"
        footer={
          <>
            {missing ? (
              <T variant="caption" accessibilityLiveRegion="polite">
                {missing}
              </T>
            ) : null}
            <BigButton
              size="large"
              icon="send-outline"
              iconRight
              label="Send report"
              disabled={!!missing}
              onPress={() => router.push('/create/checking')}
            />
          </>
        }
      >
        <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Type of problem">
          {CATEGORIES.map((c) => (
            <CategoryTile key={c} category={c} selected={draft.category === c} onPress={() => update({ category: c })} />
          ))}
        </View>

        <View style={styles.group}>
          <T variant="bodyStrong" nativeID="descLabel">
            {descLabel}
          </T>
          <TextInput
            style={[styles.input, focused && styles.inputFocused]}
            value={draft.description ?? ''}
            onChangeText={(t) => update({ description: t })}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            maxLength={120}
            placeholder={wordsRequired ? 'Example: big pothole in the bike lane' : 'Example: deep, in the bike lane'}
            placeholderTextColor={colors.ink3}
            accessibilityLabel={descLabel}
            accessibilityLabelledBy="descLabel"
            returnKeyType="done"
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  tile: {
    width: '48.5%',
    minHeight: 96,
    borderWidth: TILE_BORDER,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.canvas,
    justifyContent: 'space-between',
    padding: TILE_PAD,
    gap: spacing.xs,
  },
  // Thicker border; padding shrinks by the same amount so nothing shifts.
  tileSelected: {
    borderWidth: TILE_BORDER_SELECTED,
    borderColor: colors.ink,
    padding: TILE_PAD - (TILE_BORDER_SELECTED - TILE_BORDER),
  },
  tilePressed: { backgroundColor: colors.sunken },
  tileLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  tileLabel: { flexShrink: 1 },
  group: { gap: spacing.xs },
  input: {
    ...type.body,
    minHeight: MIN_TOUCH,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    borderRadius: radius.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.canvas,
  },
  // The ink border is the focus indicator (web would otherwise add its own blue ring).
  inputFocused: { borderColor: colors.ink, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
});
