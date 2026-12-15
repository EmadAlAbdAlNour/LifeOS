'use client';

import React, { HTMLAttributes } from 'react';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

export function Badge({ variant = 'neutral', size = 'md', style, children, className = '', ...props }: BadgeProps) {
  const getVariantStyles = (): React.CSSProperties => {
    switch (variant) {
      case 'success':
        return {
          backgroundColor: 'var(--color-status-success-bg-subtle)',
          color: 'var(--color-status-success-text)',
          border: '1px solid var(--color-status-success-border)',
        };
      case 'warning':
        return {
          backgroundColor: 'var(--color-status-warning-bg-subtle)',
          color: 'var(--color-status-warning-text)',
          border: '1px solid var(--color-status-warning-border)',
        };
      case 'danger':
        return {
          backgroundColor: 'var(--color-status-danger-bg-subtle)',
          color: 'var(--color-status-danger-text)',
          border: '1px solid var(--color-status-danger-border)',
        };
      case 'info':
        return {
          backgroundColor: 'var(--color-status-info-bg-subtle)',
          color: 'var(--color-status-info-text)',
          border: '1px solid var(--color-status-info-border)',
        };
      case 'primary':
        return {
          backgroundColor: 'var(--color-action-primary-bg)',
          color: 'var(--color-action-primary-text)',
          border: '1px solid transparent',
        };
      case 'neutral':
      default:
        return {
          backgroundColor: 'var(--color-bg-surface-inset)',
          color: 'var(--color-text-secondary)',
          border: '1px solid var(--color-border-subtle)',
        };
    }
  };

  const getSizeStyles = (): React.CSSProperties => {
    switch (size) {
      case 'sm':
        return {
          fontSize: '0.6875rem',
          padding: '1px 6px',
        };
      case 'md':
      default:
        return {
          fontSize: '0.75rem',
          padding: '2px 8px',
        };
    }
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 600,
        borderRadius: 'var(--radius-full)',
        lineHeight: 1.2,
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap',
        ...getSizeStyles(),
        ...getVariantStyles(),
        ...style,
      }}
      className={`lifeos-badge ${className}`}
      // The variant is on the DOM so the paper styles can keep a filled
      // primary pill filled: its ink is dark and needs its own background.
      data-variant={variant}
      {...props}
    >
      {children}
    </span>
  );
}
