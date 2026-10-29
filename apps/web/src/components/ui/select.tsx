'use client';

import React, { forwardRef, SelectHTMLAttributes } from 'react';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options?: Array<{ value: string; label: string; disabled?: boolean }>;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, id, options, children, style, className = '', disabled, ...props }, ref) => {
    const generatedId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1-5)', width: '100%' }}>
        {label && (
          <label
            htmlFor={generatedId}
            style={{
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'var(--color-text-secondary)',
            }}
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={generatedId}
          disabled={disabled}
          style={{
            minHeight: '44px',
            padding: '0 var(--space-3)',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-input-bg)',
            border: `1px solid ${error ? 'var(--color-status-danger-border)' : 'var(--color-input-border)'}`,
            color: 'var(--color-text-primary)',
            fontSize: '0.875rem',
            width: '100%',
            outline: 'none',
            opacity: disabled ? 0.6 : 1,
            cursor: disabled ? 'not-allowed' : 'pointer',
            ...style,
          }}
          className={`lifeos-select ${className}`}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {hint && !error && (
          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-tertiary)', marginTop: '2px' }}>
            {hint}
          </p>
        )}
        {error && (
          <p
            role="alert"
            style={{
              fontSize: '0.75rem',
              color: 'var(--color-status-danger-text)',
              fontWeight: 500,
              marginTop: '2px',
            }}
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
