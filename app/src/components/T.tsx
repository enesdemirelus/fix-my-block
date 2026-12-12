import React from 'react';
import { Text, type TextProps } from 'react-native';
import { type } from '../theme';

type Variant = keyof typeof type;

/** Typed text. Always use this instead of raw <Text> so the type scale stays consistent. */
export function T({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return (
    <Text
      {...rest}
      accessibilityRole={rest.accessibilityRole ?? (variant.startsWith('title') || variant === 'display' ? 'header' : undefined)}
      style={[type[variant], style]}
    />
  );
}
