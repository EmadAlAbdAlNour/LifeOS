import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export function Skeleton({
  variant = 'rectangular',
  width,
  height,
  className = '',
  style,
  ...props
}: SkeletonProps) {
  const borderRadius =
    variant === 'circular'
      ? 'var(--radius-full)'
      : variant === 'text'
      ? 'var(--radius-sm)'
      : 'var(--radius-md)';

  return (
    <div
      role="status"
      aria-label="Loading..."
      className={className}
      style={{
        display: 'block',
        backgroundColor: 'var(--color-bg-elevated)',
        borderRadius,
        width: width ?? (variant === 'text' ? '100%' : '100%'),
        height: height ?? (variant === 'text' ? '1rem' : '1.5rem'),
        animation: 'lifeos-pulse 1.5s ease-in-out infinite',
        ...style,
      }}
      {...props}
    />
  );
}
