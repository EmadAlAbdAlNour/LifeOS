'use client';

import React, { forwardRef, TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, style, className = '', disabled, ...props }, ref) => {
    const generatedId = id || (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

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
        <textarea
          ref={ref}
          id={generatedId}
          disabled={disabled}
          style={{
            minHeight: '80px',
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-input-bg)',
            border: `1px solid ${error ? 'var(--color-status-danger-border)' : 'var(--color-input-border)'}`,
            color: 'var(--color-text-primary)',
            fontSize: '0.875rem',
            width: '100%',
            lineHeight: 1.5,
            resize: 'vertical',
            outline: 'none',
            opacity: disabled ? 0.6 : 1,
            cursor: disabled ? 'not-allowed' : 'text',
            ...style,
          }}
          className={`lifeos-textarea ${className}`}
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

Textarea.displayName = 'Textarea';
