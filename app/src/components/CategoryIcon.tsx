import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import type { Category } from '../types';
import type { IconName } from './BigButton';

export const CATEGORY_ICONS: Record<Category, IconName> = {
  pothole: 'road-variant',
  streetlight: 'lightbulb-off-outline',
  trash: 'trash-can-outline',
  flooding: 'waves',
  tree: 'pine-tree',
  abandoned_car: 'car-off',
  other: 'help-circle-outline',
};

export function CategoryIcon({ category, size = 28, color = '#111418' }: { category: Category; size?: number; color?: string }) {
  return (
    <MaterialCommunityIcons
      name={CATEGORY_ICONS[category]}
      size={size}
      color={color}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
