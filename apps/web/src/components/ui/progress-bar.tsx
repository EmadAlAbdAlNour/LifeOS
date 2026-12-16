import React from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatPercentLabel, progressAriaLabel } from './progress-label';

export interface ProgressBarProps {
  value: number; // 0 to 100
  max?: number;
  label?: string;
  showValueLabel?: boolean;
  variant?: 'primary' | 'success' | 'warning' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  style?: React.CSSProperties;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  showValueLabel = false,
  variant = 'primary',
  size = 'md',
  className = '',
  style,
}: ProgressBarProps) {
  const { locale } = useTranslation();
  const percentage = Math.min(Math.max(Math.round((value / max) * 100), 0), 100);

  const height = size === 'sm' ? '6px' : size === 'lg' ? '12px' : '8px';

  const fillColor =
    variant === 'success'
      ? 'var(--color-status-success)'
      : variant === 'warning'
      ? 'var(--color-status-warning)'
      : variant === 'danger'
      ? 'var(--color-status-danger)'
      : 'var(--color-accent-primary)';

  return (
    <div className={className} style={{ width: '100%', ...style }}>
      {(label || showValueLabel) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 'var(--space-1)',
            fontSize: 'var(--font-size-xs)',
            fontWeight: 'var(--font-weight-medium)',
            color: 'var(--color-text-secondary)',
          }}
        >
          {label && <span>{label}</span>}
          {showValueLabel && (
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              <bdi>{formatPercentLabel(percentage, locale)}</bdi>
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? progressAriaLabel(percentage, locale)}
        style={{
          width: '100%',
          height,
          backgroundColor: 'var(--color-bg-elevated)',
          borderRadius: 'var(--radius-full)',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            width: `${percentage}%`,
            height: '100%',
            backgroundColor: fillColor,
            borderRadius: 'var(--radius-full)',
            // Fill from the inline start, so a bar fills from the right in
            // Arabic and from the left in English - the same rule for every
            // bar in the app, whichever card it sits in.
            marginInlineStart: 0,
            marginInlineEnd: 'auto',
            transition: 'width var(--motion-duration-normal) var(--motion-ease-out)',
          }}
        />
      </div>
    </div>
  );
}
