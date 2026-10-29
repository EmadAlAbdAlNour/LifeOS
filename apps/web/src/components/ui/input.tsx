'use client';

import React, { forwardRef, InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, style, className = '', disabled, ...props }, ref) => {
    const generatedId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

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
        <input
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
            transition: 'border-color var(--motion-duration-fast) var(--motion-ease-out), box-shadow var(--motion-duration-fast) var(--motion-ease-out)',
            outline: 'none',
            opacity: disabled ? 0.6 : 1,
            cursor: disabled ? 'not-allowed' : 'text',
            ...style,
          }}
          className={`lifeos-input ${className}`}
          {...props}
        />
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

Input.displayName = 'Input';
