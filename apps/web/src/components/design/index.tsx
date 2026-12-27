'use client';

// Life OS — Design primitives
// The one layer every screen draws from: a card, its head, an icon chip, a
// button, a chip, a ring, a sparkline, a nav item and a field. They read the
// surface tokens (--home-* custom properties, generated from
// packages/design-tokens/src/colors/home.ts) and carry no colour of their own,
// so a visual change is a token value and nothing else.
//
// The mobile app implements the same set over the same tokens in
// apps/mobile/src/components/design.

import React from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';

/* ------------------------------------------------------------------ card */

export function Card({
  children,
  className = '',
  as: Tag = 'section',
  label,
  ...rest
}: {
  children?: React.ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
  label?: string;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={`ui-card ${className}`.trim()} aria-label={label} {...rest}>
      {children}
    </Tag>
  );
}

export function CardHead({ children }: { children: React.ReactNode }) {
  return <div className="ui-card-head">{children}</div>;
}

export type Tone = 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';

export function CardTitle({
  icon,
  tone = 'accent',
  children,
}: {
  icon?: React.ReactNode;
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <h2 className="ui-card-title">
      {icon ? <IconChip tone={tone}>{icon}</IconChip> : null}
      {children}
    </h2>
  );
}

export function CardLink({ href, children }: { href?: string; children: React.ReactNode }) {
  const body = (
    <>
      {children}
      <ChevronRight className="ui-arrow" size={13} aria-hidden="true" />
    </>
  );
  return href ? (
    <Link className="ui-card-link" href={href}>
      {body}
    </Link>
  ) : (
    <span className="ui-card-link">{body}</span>
  );
}

export function IconChip({ children, tone = 'accent' }: { children: React.ReactNode; tone?: Tone }) {
  return <span className={`ui-icon-chip ui-icon-chip--${tone}`}>{children}</span>;
}

/* ---------------------------------------------------------------- button */

export function Button({
  children,
  variant = 'primary',
  tone,
  onClick,
  disabled,
  type = 'button',
  className = '',
  href,
  form,
  style,
}: {
  children: React.ReactNode;
  variant?: 'primary' | 'onImage' | 'ghost';
  /** A filled primary in its section's colour instead of the app blue. */
  tone?: 'accent' | 'success' | 'warning' | 'purple' | 'teal';
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  href?: string;
  /** The form this button submits, when it lives outside that form - a sheet
      footer is a sibling of the scrolling body, so its Save needs the id. */
  form?: string;
  style?: React.CSSProperties;
}) {
  const cls = `ui-button ui-button--${variant}${tone ? ` ui-button--tone-${tone}` : ''} ${className}`.trim();
  if (href) {
    return (
      <Link href={href} className={cls} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} form={form} style={style}>
      {children}
    </button>
  );
}

export function IconButton({
  children,
  label,
  onClick,
  active = false,
  className = '',
  badge = false,
}: {
  children: React.ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
  badge?: boolean;
}) {
  return (
    <button
      type="button"
      className={`ui-icon-button${active ? ' ui-icon-button--active' : ''} ${className}`.trim()}
      aria-label={label}
      onClick={onClick}
    >
      {children}
      {badge ? <span className="ui-icon-button-dot" /> : null}
    </button>
  );
}

/* ------------------------------------------------------------- avatar */

export function Avatar({ name, email }: { name?: string | null; email?: string | null }) {
  const initial = (name?.trim() || email?.trim() || 'E').charAt(0).toUpperCase();
  return (
    <span className="ui-avatar" aria-hidden="true">
      {initial}
    </span>
  );
}

/* ----------------------------------------------------------- nav item */

export function NavItem({
  href,
  icon,
  active = false,
  onClick,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`ui-nav-item${active ? ' ui-nav-item--active' : ''}`}
    >
      {icon}
      <span>{children}</span>
    </Link>
  );
}

/* ------------------------------------------------------------------ chip */

export function Chip({ tone, children }: { tone: 'late' | 'soon' | 'done'; children: React.ReactNode }) {
  return <span className={`ui-chip ui-chip--${tone}`}>{children}</span>;
}

/* ------------------------------------------------------------------ page */

export function Page({ children }: { children: React.ReactNode }) {
  return <div className="ui-page">{children}</div>;
}

export function PageHead({
  title,
  subtitle,
  icon,
  tone = 'accent',
  children,
}: {
  title: string;
  /** The page's one-line promise, set under the title the way the hero sets its own. */
  subtitle?: string;
  /** The section's own glyph in its tinted tile, the way every Home card head carries one. */
  icon?: React.ReactNode;
  tone?: Tone;
  children?: React.ReactNode;
}) {
  return (
    <div className="ui-page-head">
      <div className="ui-page-heading">
        <h1 className="ui-page-title">
          {icon ? <IconChip tone={tone}>{icon}</IconChip> : null}
          <span>{title}</span>
        </h1>
        {subtitle ? <p className="ui-page-subtitle">{subtitle}</p> : null}
      </div>
      {children ? <div className="ui-page-tools">{children}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ list */

export function List({ children }: { children: React.ReactNode }) {
  return <div className="ui-list">{children}</div>;
}

export function Row({
  check,
  title,
  overdue = false,
  done = false,
  meta,
  side,
  actions,
  bar,
  onOpen,
}: {
  check?: React.ReactNode;
  title: React.ReactNode;
  overdue?: boolean;
  done?: boolean;
  meta?: React.ReactNode;
  side?: React.ReactNode;
  actions?: React.ReactNode;
  /** A measure that belongs to the row, printed under its meta line. */
  bar?: React.ReactNode;
  /**
   * The row itself is the way in. The whole text block becomes one button and
   * carries a chevron, so a row never needs its own Edit and Delete links.
   */
  onOpen?: () => void;
}) {
  const main = (
    <div className="ui-row-main">
      <span
        dir="auto"
        className={`ui-row-title${overdue ? ' ui-row-title--overdue' : ''}${done ? ' ui-row-title--done' : ''}`}
      >
        {title}
      </span>
      {meta ? <span className="ui-row-meta">{meta}</span> : null}
      {bar ? <span className="ui-row-bar">{bar}</span> : null}
    </div>
  );

  return (
    <div className={`ui-row${onOpen ? ' ui-row--open' : ''}`}>
      {check ? <span className="ui-row-side">{check}</span> : null}
      {onOpen ? (
        <button type="button" className="ui-row-open" onClick={onOpen}>
          {main}
          <ChevronRight className="ui-arrow ui-row-chevron" size={16} aria-hidden="true" />
        </button>
      ) : (
        main
      )}
      {side ? <span className="ui-row-side">{side}</span> : null}
      {actions ? <div className="ui-row-actions">{actions}</div> : null}
    </div>
  );
}

export function Check({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange?: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className="ui-check"
    >
      <CheckMark />
    </button>
  );
}

function CheckMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true">
      <path d="m4 12.5 5.5 5.5L20 6.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RowAction({
  children,
  onClick,
  danger = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button type="button" className="ui-row-action" data-danger={danger ? 'true' : undefined} onClick={onClick}>
      {children}
    </button>
  );
}

/* A filter on a page's toolbar: a pill that opens a list. The chevron is a real
   icon so it points down in every browser and sits at the reading end. */
export function SelectPill({
  options,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  return (
    <span className="ui-pill-select">
      <select {...props} className={`ui-pill-select-input ${className}`.trim()}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown className="ui-pill-select-arrow" size={14} aria-hidden="true" />
    </span>
  );
}

/* ----------------------------------------------------------------- field */

export function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="ui-field">
      <label className="ui-field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function TextInput({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`ui-input ${className}`.trim()} />;
}

export function TextArea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`ui-textarea ${className}`.trim()} />;
}

export function SelectInput({
  options,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  return (
    <select {...props} className={`ui-select ${className}`.trim()}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/* ----------------------------------------------------------------- sheet */

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const sheetRef = React.useRef<HTMLDivElement>(null);

  // A dialog takes the keyboard with it: the first field on open, Tab kept
  // inside, Escape to close, and the reader's place given back on close.
  React.useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const controls = () =>
      Array.from(
        sheetRef.current?.querySelectorAll<HTMLElement>(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    const field = controls().find((el) => el.matches('input, select, textarea'));
    (field ?? controls()[0])?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = controls();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      // Give the place back after the sheet is gone from the page.
      const target = previous;
      requestAnimationFrame(() => target?.focus?.());
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="ui-sheet-backdrop" onClick={onClose} role="presentation">
      <div
        ref={sheetRef}
        className="ui-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ui-sheet-head">
          <h2 className="ui-sheet-title">{title}</h2>
          <IconButton label="close" onClick={onClose}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </IconButton>
        </div>
        {/* The body scrolls; the actions do not. A sheet whose Cancel and Save
            scroll away is a sheet with no way out at phone height. */}
        <div className="ui-sheet-body">{children}</div>
        {/* The caller's own action row is the row: wrapping it in a second
            flex row kept it from wrapping at phone width, and pushed the
            first action off the sheet. */}
        {footer ? <div className="ui-sheet-footer">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- empty state */

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="ui-empty-state">
      <span className="ui-empty-title">{title}</span>
      {description ? <span className="ui-empty-desc">{description}</span> : null}
      {action}
    </div>
  );
}

export function FilterChip({
  active = false,
  onClick,
  children,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`ui-filter-chip${active ? ' ui-filter-chip--active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function FocusCard({
  label,
  title,
  meta,
  actions,
  onOpen,
  children,
}: {
  label: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  onOpen?: () => void;
  children?: React.ReactNode;
}) {
  // Only the label/title/meta block is the open control. Children stay
  // outside the button: they can hold their own controls (the focused
  // project's milestone checkboxes), and interactive content nested inside
  // a button is neither valid nor reachable as itself.
  const heading = (
    <span className="ui-focus-text">
      <span className="ui-focus-label">{label}</span>
      <span className="ui-focus-record">
        <span dir="auto" className="ui-focus-title">
          {title}
        </span>
        {meta ? <span className="ui-row-meta">{meta}</span> : null}
      </span>
    </span>
  );

  return (
    <Card label={label}>
      <div className="ui-focus">
        <div className="ui-focus-main">
          <span className="ui-focus-text">
            {onOpen ? (
              <button type="button" className="ui-focus-open" onClick={onOpen}>
                {heading}
                <ChevronRight className="ui-arrow ui-row-chevron" size={16} aria-hidden="true" />
              </button>
            ) : (
              heading
            )}
            {children}
          </span>
        </div>
        {actions ? <div className="ui-focus-actions">{actions}</div> : null}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------ data marks */

export function Ring({
  value,
  size = 78,
  stroke = 7,
  color,
  track = 'var(--home-ring-track)',
  label,
  sublabel,
  gradient,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color: string;
  track?: string;
  label?: string;
  sublabel?: string;
  /**
   * A two-stop stroke instead of a flat one. The day's receipt is the only
   * ring that carries it: blue at the start of the day, cyan by the end.
   */
  gradient?: { from: string; to: string };
  /** Anything that should sit in the middle instead of the printed label. */
  children?: React.ReactNode;
}) {
  const gradientId = `ring-${React.useId().replace(/:/g, '')}`;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const dash = (clamped / 100) * circumference;
  // At zero the arc is a zero-length dash, and a round cap still paints it as a
  // dot at the top of the ring. An empty ring should look empty.

  return (
    <span className="ui-ring" style={{ '--ring-size': `${size}px` } as React.CSSProperties}>
      <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" aria-hidden="true">
        {gradient ? (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor={gradient.from} />
              <stop offset="1" stopColor={gradient.to} />
            </linearGradient>
          </defs>
        ) : null}
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={gradient ? `url(#${gradientId})` : color}
          strokeWidth={stroke}
          strokeLinecap={dash === 0 ? 'butt' : 'round'}
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children ??
        (label ? (
          <span className="ui-ring-value">
            <b>{label}</b>
            {sublabel ? <span>{sublabel}</span> : null}
          </span>
        ) : null)}
    </span>
  );
}

export function Sparkline({
  series,
  width = 96,
  height = 44,
  color = 'var(--home-sparkline)',
}: {
  series: readonly number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  if (series.length < 2) return null;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const points = series
    .map((value, index) => {
      const x = (index / (series.length - 1)) * (width - 4) + 2;
      const y = height - 4 - ((value - min) / span) * (height - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const last = series[series.length - 1];
  const lastX = width - 2;
  const lastY = height - 4 - ((last - min) / span) * (height - 10);

  return (
    <svg className="ui-sparkline" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r="2.6" fill={color} />
    </svg>
  );
}

/**
 * The area chart: a series drawn as one smooth line with its fill beneath it.
 * It is the same shape whether the series is a week of habit check-ins or a
 * month of spending, and it carries no colour of its own.
 */
export function AreaChart({
  series,
  color = 'var(--home-chart-line)',
  fill = 'var(--home-chart-fill)',
  height = 96,
  strokeWidth = 2.4,
}: {
  series: readonly number[];
  color?: string;
  fill?: string;
  height?: number;
  strokeWidth?: number;
}) {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  if (series.length < 2) return null;

  const width = 320;
  const top = 6;
  const bottom = height - 6;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const points = series.map((value, index) => {
    const x = (index / (series.length - 1)) * width;
    const y = bottom - ((value - min) / span) * (bottom - top);
    return [x, y] as const;
  });

  // A curve through the midpoints: smooth without overshooting the data.
  let line = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let index = 1; index < points.length; index += 1) {
    const [px, py] = points[index - 1];
    const [x, y] = points[index];
    const cx = (px + x) / 2;
    line += ` C ${cx.toFixed(1)} ${py.toFixed(1)}, ${cx.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const areaPath = `${line} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      className="ui-area"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} />
          <stop offset="100%" stopColor={fill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#area-${id})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ------------------------------------------------------------ hero media */

/**
 * The hero's photograph. Two purpose-composed sources: one wide frame for the
 * desktop banner, one narrow frame for the phone banner. The gradient on the
 * banner stays underneath, so a slow load, a missing file or a failed request
 * shows the designed gradient instead of a broken image.
 */
export function HeroMedia({ desktop, mobile }: { desktop: string; mobile: string }) {
  const [state, setState] = React.useState<'loading' | 'ready' | 'failed'>('loading');
  if (state === 'failed') return null;
  return (
    <picture className="ui-hero-media">
      <source media="(max-width: 899px)" srcSet={mobile} />
      <img
        className={`ui-hero-img${state === 'ready' ? ' ui-hero-img--ready' : ''}`}
        src={desktop}
        alt=""
        aria-hidden="true"
        decoding="async"
        onLoad={() => setState('ready')}
        onError={() => setState('failed')}
      />
    </picture>
  );
}

/* ------------------------------------------------------------------ field */

export function SearchField({
  placeholder,
  shortcut,
  value,
  onChange,
  id,
}: {
  placeholder: string;
  shortcut?: string;
  value?: string;
  onChange?: (value: string) => void;
  id?: string;
}) {
  return (
    <label className="ui-search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        id={id}
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        {...(value !== undefined ? { value, onChange: (event) => onChange?.(event.target.value) } : {})}
      />
      {shortcut ? <span className="ui-search-key">{shortcut}</span> : null}
    </label>
  );
}

/* ------------------------------------------------------------------- misc */

export function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="ui-empty">{children}</p>;
}

export function ProgressBar({
  value,
  tone = 'accent',
  color,
}: {
  value: number;
  tone?: 'accent' | 'success' | 'goals' | 'warning' | 'danger';
  /** An exact fill colour, for a bar that follows the data's own rule. */
  color?: string;
}) {
  return (
    <div className="ui-bar">
      <div
        className={`ui-bar-fill ui-bar-fill--${tone}`}
        style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          ...(color ? { backgroundColor: color } : null),
        }}
      />
    </div>
  );
}
