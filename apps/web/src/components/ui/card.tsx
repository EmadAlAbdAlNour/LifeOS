'use client';

import React, { HTMLAttributes } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevation?: 'flat' | 'raised' | 'elevated';
}

export function Card({ style, className = '', elevation = 'raised', children, ...props }: CardProps) {
  const shadow =
    elevation === 'elevated'
      ? 'var(--shadow-lg)'
      : elevation === 'raised'
      ? 'var(--shadow-sm)'
      : 'none';

  return (
    <div
      style={{
        // The paper of the receipt: a slip with a heavy rule at its head. Colours
        // and rules come from the shell stylesheet so every screen shares them.
        boxShadow: shadow,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        transition: 'box-shadow var(--motion-duration-fast) var(--motion-ease-out), border-color var(--motion-duration-fast) var(--motion-ease-out)',
        ...style,
      }}
      className={`lifeos-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ style, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      style={{
        padding: 'var(--space-5) var(--space-5) var(--space-2) var(--space-5)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-1)',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}

export function CardTitle({ as = 'h3', style, children, ...props }: CardTitleProps) {
  const Component = as;
  return (
    <Component
      style={{
        fontSize: as === 'h1' ? '1.5rem' : '1.0625rem',
        fontWeight: 600,
        color: 'var(--color-text-primary)',
        letterSpacing: '-0.015em',
        ...style,
      }}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardDescription({ style, children, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      style={{
        fontSize: '0.8125rem',
        color: 'var(--color-text-secondary)',
        lineHeight: 1.4,
        ...style,
      }}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({ style, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      style={{
        padding: 'var(--space-3) var(--space-5) var(--space-5) var(--space-5)',
        flex: 1,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardFooter({ style, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      style={{
        padding: 'var(--space-3) var(--space-5)',
        borderTop: '1px solid var(--color-border-subtle)',
        backgroundColor: 'var(--color-bg-surface-inset)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--space-2)',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}
