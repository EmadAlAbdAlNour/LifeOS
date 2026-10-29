'use client';

import React, { forwardRef, ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', isLoading = false, disabled, children, style, className = '', ...props }, ref) => {
    const getVariantStyles = (): React.CSSProperties => {
      switch (variant) {
        case 'primary':
          return {
            backgroundColor: 'var(--color-action-primary-bg)',
            color: 'var(--color-action-primary-text)',
            border: '1px solid transparent',
          };
        case 'secondary':
          return {
            backgroundColor: 'var(--color-action-secondary-bg)',
            color: 'var(--color-action-secondary-text)',
            border: '1px solid var(--color-action-secondary-border)',
          };
        case 'danger':
          return {
            backgroundColor: 'var(--color-status-danger-solid)',
            color: 'var(--color-text-inverse)',
            border: '1px solid transparent',
          };
        case 'outline':
          return {
            backgroundColor: 'transparent',
            color: 'var(--color-text-primary)',
            border: '1px solid var(--color-border-default)',
          };
        case 'ghost':
          return {
            backgroundColor: 'transparent',
            color: 'var(--color-text-secondary)',
            border: '1px solid transparent',
          };
      }
    };

    const getSizeStyles = (): React.CSSProperties => {
      switch (size) {
        case 'sm':
          return {
            minHeight: '36px',
            padding: '0 var(--space-3)',
            fontSize: '0.8125rem',
            borderRadius: 'var(--radius-sm)',
          };
        case 'lg':
          return {
            minHeight: '48px',
            padding: '0 var(--space-6)',
            fontSize: '1rem',
            borderRadius: 'var(--radius-lg)',
          };
        case 'md':
        default:
          return {
            minHeight: '44px', // NFR-A11Y-005: 44px min touch target
            padding: '0 var(--space-4)',
            fontSize: '0.875rem',
            borderRadius: 'var(--radius-md)',
          };
      }
    };

    const baseStyles: React.CSSProperties = {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 'var(--space-2)',
      fontWeight: 600,
      cursor: disabled || isLoading ? 'not-allowed' : 'pointer',
      opacity: disabled || isLoading ? 0.6 : 1,
      transition: 'transform var(--motion-duration-fast) var(--motion-ease-out), background-color var(--motion-duration-fast) var(--motion-ease-out), border-color var(--motion-duration-fast) var(--motion-ease-out)',
      outline: 'none',
      userSelect: 'none',
      ...getSizeStyles(),
      ...getVariantStyles(),
      ...style,
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        style={baseStyles}
        className={`lifeos-btn ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <span
              style={{
                width: '14px',
                height: '14px',
                border: '2px solid currentColor',
                borderTopColor: 'transparent',
                borderRadius: '50%',
                display: 'inline-block',
                animation: 'lifeos-spin 0.7s linear infinite',
              }}
            />
            <span>{children}</span>
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
