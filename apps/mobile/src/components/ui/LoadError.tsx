// Life OS Mobile — "The load failed" state
// Standards: NFR-ERR-001, NFR-A11Y-002
//
// A screen that could not reach the server and has nothing cached to show says
// so and offers the retry. It never borrows the empty state's words: "you have
// nothing" and "nothing arrived" look the same on screen and mean opposite
// things, and the first one is a lie the person cannot tell apart from the
// truth.

import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { EmptyState } from './EmptyState';
import { useTranslation } from '../../lib/i18n';

export interface LoadErrorProps {
  /** A screen that names its own subject, e.g. "Could not load the review." */
  title?: string;
  description?: string;
  onRetry: () => void;
  style?: StyleProp<ViewStyle>;
}

export function LoadError({ title, description, onRetry, style }: LoadErrorProps) {
  const { t } = useTranslation();

  return (
    <EmptyState
      iconName="alertTriangle"
      title={title ?? t('common.loadFailed')}
      description={description ?? t('common.loadFailedBody')}
      actionLabel={t('common.retry')}
      onAction={onRetry}
      style={style}
    />
  );
}
