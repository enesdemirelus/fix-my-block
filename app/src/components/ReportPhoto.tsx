import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { photoUrl } from '../api';
import { colors, spacing } from '../theme';
import type { Category } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { T } from './T';

/**
 * A report's photo, or, for reports sent without a photo, a gray panel with
 * the category icon. `compact` hides the "No photo" words (list thumbnails).
 */
export function ReportPhoto({
  url,
  category,
  style,
  label,
  compact,
}: {
  url: string | null | undefined;
  category: Category;
  style: StyleProp<ImageStyle>;
  /** Screen reader label for the photo. Omit to hide it from screen readers. */
  label?: string;
  compact?: boolean;
}) {
  if (url) {
    return (
      <Image
        source={{ uri: url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:') ? url : photoUrl(url) }}
        style={style}
        contentFit="cover"
        transition={150}
        accessible={!!label}
        accessibilityLabel={label}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View
      style={[style as StyleProp<ViewStyle>, styles.empty]}
      accessible={!!label}
      accessibilityLabel={label ? 'No photo was added' : undefined}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!label}
    >
      <CategoryIcon category={category} size={compact ? 28 : 48} color={colors.ink3} />
      {compact ? null : (
        <T variant="caption" style={{ color: colors.ink2 }}>
          No photo added
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    backgroundColor: colors.sunken,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
