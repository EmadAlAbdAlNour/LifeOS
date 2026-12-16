'use client';

import React from 'react';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedControlOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  style?: React.CSSProperties;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  style,
}: SegmentedControlProps<T>) {
  const isSm = size === 'sm';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      style={{
        display: 'inline-flex',
        padding: '3px',
        borderRadius: 'var(--radius-md)',
        backgroundColor: 'var(--color-bg-surface-inset)',
        border: '1px solid var(--color-border-subtle)',
        userSelect: 'none',
        ...style,
      }}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            style={{
              padding: isSm ? '4px 8px' : '6px 14px',
              fontSize: isSm ? '0.75rem' : '0.8125rem',
              fontWeight: isSelected ? 600 : 500,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: isSelected ? 'var(--color-bg-surface)' : 'transparent',
              color: isSelected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: isSelected ? 'var(--shadow-sm)' : 'none',
              cursor: option.disabled ? 'not-allowed' : 'pointer',
              opacity: option.disabled ? 0.5 : 1,
              transition: 'background-color var(--motion-duration-fast) var(--motion-ease-out), color var(--motion-duration-fast) var(--motion-ease-out)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-1-5)',
              minHeight: isSm ? '30px' : '36px',
            }}
            className="lifeos-segmented-btn"
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
