// Life OS Mobile — the design layer
//
// The phone's half of the web's design layer: the same roles, the same order,
// the same one blue. Every screen reads from here so a change is a change in one
// place, and so a screen cannot quietly keep the old look. Values come from the
// shared palette (packages/design-tokens/src/colors/home.ts) through
// useTheme().home; nothing here invents a colour.

import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { formatPercent } from '../../lib/receipt-format';

/* ------------------------------------------------------------------ screen */

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { home } = useTheme();
  return <View style={[{ flex: 1, backgroundColor: home.canvas }, style]}>{children}</View>;
}

export type Tone = 'accent' | 'success' | 'warning' | 'teal' | 'purple' | 'danger';

/** The pale wash a glyph sits in, in the section's own colour. */
export function IconTile({
  tone = 'accent',
  size = 34,
  children,
}: {
  tone?: Tone;
  size?: number;
  children: React.ReactNode;
}) {
  const { home } = useTheme();
  const pair = {
    accent: [home.tileBlueBg, home.tileBlueFg],
    success: [home.tileGreenBg, home.tileGreenFg],
    warning: [home.tileAmberBg, home.tileAmberFg],
    teal: [home.tileTealBg, home.tileTealFg],
    purple: [home.tilePurpleBg, home.tilePurpleFg],
    danger: [home.dangerBg, home.danger],
  }[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.33),
        backgroundColor: pair[0],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<{ color?: string }>, { color: pair[1] })
        : children}
    </View>
  );
}

const RING_COLOR: Record<Tone, (home: ReturnType<typeof useTheme>['home']) => string> = {
  accent: (home) => home.ringBlue,
  success: (home) => home.ringGreen,
  warning: (home) => home.tileAmberFg,
  teal: (home) => home.ringMint,
  purple: (home) => home.ringPurple,
  danger: (home) => home.danger,
};

/** A page's title row: the section's tile and heading on the reading side, one action on the other. */
export function PageHead({
  title,
  subtitle,
  icon,
  tone = 'accent',
  action,
}: {
  title: string;
  subtitle?: string;
  /** The section's own glyph, in its tinted tile, the way every Home card head carries one. */
  icon?: React.ReactNode;
  tone?: Tone;
  action?: React.ReactNode;
}) {
  const { home } = useTheme();
  const { textAlign, rowDirection } = useTranslation();
  return (
    <View style={{ flexDirection: rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1, flexDirection: rowDirection, alignItems: 'center', gap: 10 }}>
        {icon ? (
          <IconTile tone={tone} size={40}>
            {icon}
          </IconTile>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={{ color: home.textPrimary, fontSize: 22, fontWeight: '700', letterSpacing: -0.4, textAlign }}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ color: home.textMuted, fontSize: 12, marginTop: 2, textAlign }}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      {action}
    </View>
  );
}

/* ------------------------------------------------------------------- card */

/** A surface that lifts off the canvas with a shadow instead of a border. */
export function Card({ children, label, style }: { children: React.ReactNode; label?: string; style?: StyleProp<ViewStyle> }) {
  const { home } = useTheme();
  return (
    <View
      accessibilityLabel={label}
      style={[
        {
          backgroundColor: home.card,
          borderRadius: 16,
          padding: 14,
          shadowColor: home.cardShadow,
          shadowOpacity: 1,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A card's title row, with the mark before it in its tinted tile. */
export function CardHead({ title, icon, tone = 'accent' }: { title: string; icon?: React.ReactNode; tone?: Tone }) {
  const { home } = useTheme();
  const { rowDirection, textAlign } = useTranslation();
  return (
    <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 9, marginBottom: 10 }}>
      {icon ? (
        <IconTile tone={tone} size={30}>
          {icon}
        </IconTile>
      ) : null}
      <Text style={{ color: home.textPrimary, fontSize: 15, fontWeight: '700', flex: 1, textAlign }}>{title}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------- ring */

/**
 * A proportion, drawn as a ring rather than a bar. The middle carries the figure
 * or a glyph, the same way the Home rings do.
 */
export function Ring({
  value,
  size = 68,
  stroke = 7,
  color,
  track,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const { home } = useTheme();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const dash = (clamped / 100) * circumference;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track ?? home.ringTrack} strokeWidth={stroke} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap={dash === 0 ? 'butt' : 'round'}
          strokeDasharray={[dash, Math.max(circumference - dash, 0)]}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children ? (
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
        </View>
      ) : null}
    </View>
  );
}

/* --------------------------------------------------------------- progress */

/** How far along something is: one track, one fill, starting at the reading edge. */
export function Progress({ value }: { value: number }) {
  const { home } = useTheme();
  const { rowDirection } = useTranslation();
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      style={{ height: 4, borderRadius: 2, backgroundColor: home.inset, flexDirection: rowDirection, overflow: 'hidden' }}
    >
      <View style={{ width: `${pct}%`, height: 4, borderRadius: 2, backgroundColor: home.accent }} />
    </View>
  );
}

/* -------------------------------------------------------------------- row */

/**
 * One record: the box that owns it at the reading start, the text block that
 * opens it, and the one chevron at the end. The row is the only way in.
 */
export function Row({
  title,
  meta,
  check,
  chip,
  progress,
  progressTone = 'accent',
  onOpen,
  trailing,
  first,
}: {
  title: string;
  meta?: string;
  check?: React.ReactNode;
  chip?: React.ReactNode;
  /** How far along the record is, when the record has a finish line. Drawn as a ring. */
  progress?: number;
  progressTone?: Tone;
  onOpen?: () => void;
  trailing?: React.ReactNode;
  first?: boolean;
}) {
  const { home } = useTheme();
  const { rowDirection, textAlign, isRTL, locale } = useTranslation();

  const body = (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 6 }}>
        <Text
          numberOfLines={1}
          style={{ color: home.textPrimary, fontSize: 13.5, fontWeight: '600', flexShrink: 1, textAlign }}
        >
          {title}
        </Text>
        {chip}
      </View>
      {meta ? (
        <Text numberOfLines={1} style={{ color: home.textMeta, fontSize: 11, marginTop: 2, textAlign }}>
          {meta}
        </Text>
      ) : null}
    </View>
  );

  // A proportion on a row is a ring at the reading end, not a bar under the
  // text: the same rule the Home rings follow.
  const progressRing =
    progress === undefined ? null : (
      <Ring value={progress} size={40} stroke={5} color={RING_COLOR[progressTone](home)}>
        <Text style={{ color: home.textPrimary, fontSize: 10.5, fontWeight: '700' }}>
          {formatPercent(progress, locale)}
        </Text>
      </Ring>
    );

  const chevron = isRTL ? (
    <ChevronLeft size={16} color={home.textMuted} />
  ) : (
    <ChevronRight size={16} color={home.textMuted} />
  );

  const rowStyle: StyleProp<ViewStyle> = {
    flexDirection: rowDirection,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 11,
    borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
    borderTopColor: home.divider,
  };

  const content = (
    <>
      {check ? <View style={{ marginEnd: 14, marginStart: 2 }}>{check}</View> : null}
      {body}
      {progressRing}
      {trailing}
      {onOpen ? <View style={{ opacity: 0.45 }}>{chevron}</View> : null}
    </>
  );

  if (!onOpen) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

/* ---------------------------------------------------------------- controls */

/** The one primary action on a screen, in the one blue. */
/**
 * A filled primary wears its section's colour, not the app blue: tasks blue,
 * habits green, goals purple, projects amber, money teal. The values are the
 * web app's `--home-action-*` tokens, so one screen does not read as two
 * products across the two platforms.
 */
const ACTION_FILL: Record<Tone, string> = {
  accent: '#2563EB',
  success: '#14785A',
  warning: '#96600B',
  purple: '#7C4DF0',
  teal: '#146C7D',
  danger: '#B42318',
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  tone = 'accent',
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  /** A filled primary in its section's colour instead of the app blue. */
  tone?: Tone;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  const { home } = useTheme();
  const { rowDirection } = useTranslation();
  const palette = {
    primary: { bg: ACTION_FILL[tone], fg: '#FFFFFF', border: 'transparent' },
    secondary: { bg: home.card, fg: home.textPrimary, border: home.divider },
    ghost: { bg: 'transparent', fg: home.textSecondary, border: 'transparent' },
    danger: { bg: home.dangerBg, fg: home.danger, border: 'transparent' },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: rowDirection,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: palette.bg,
        borderColor: palette.border,
        borderWidth: variant === 'secondary' ? 1 : 0,
        borderRadius: 10,
        minHeight: 44,
        paddingVertical: 10,
        paddingHorizontal: 14,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      {icon}
      <Text style={{ color: palette.fg, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** A filter or a state: one pill, no border on the page. */
export function Pill({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const { home } = useTheme();
  const { isRTL } = useTranslation();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!active } : undefined}
      onPress={onPress}
      style={{
        backgroundColor: active ? home.accent : home.inset,
        borderRadius: 999,
        minHeight: 44,
        justifyContent: 'center',
        paddingVertical: 7,
        paddingHorizontal: 12,
      }}
    >
      {/* The pill's own paragraph direction: a leading # is neutral, and in an
          LTR paragraph it lands on the wrong side of an Arabic word. */}
      <Text
        style={{
          color: active ? home.accentText : home.textSecondary,
          fontSize: 12,
          fontWeight: '600',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A row of filters. It wraps: scrolling sideways hid every filter past the edge
 * and cut the last one mid-word, with nothing on screen saying more existed.
 * The web app wraps for the same reason.
 */
export function FilterRow({ children }: { children: React.ReactNode }) {
  const { rowDirection } = useTranslation();
  return (
    <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {children}
    </View>
  );
}

/** The one search field a screen gets, in the toolbar. */
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  const { home } = useTheme();
  const { textAlign } = useTranslation();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={home.textMuted}
      accessibilityLabel={placeholder}
      style={{
        backgroundColor: home.inset,
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        color: home.textPrimary,
        fontSize: 13,
        textAlign,
      }}
    />
  );
}

/** A labelled field inside a sheet. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const { home } = useTheme();
  const { textAlign } = useTranslation();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: home.textSecondary, fontSize: 12, fontWeight: '600', textAlign }}>{label}</Text>
      {children}
    </View>
  );
}

export function TextField(props: React.ComponentProps<typeof TextInput>) {
  const { home } = useTheme();
  const { textAlign } = useTranslation();
  return (
    <TextInput
      {...props}
      placeholderTextColor={home.textMuted}
      style={[
        {
          backgroundColor: home.inset,
          borderRadius: 10,
          paddingVertical: 10,
          paddingHorizontal: 12,
          color: home.textPrimary,
          fontSize: 13,
          textAlign,
        },
        props.style,
      ]}
    />
  );
}

/* ------------------------------------------------------------------ sheet */

/** The editor: one sheet, its title, its body and its actions at the foot. */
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
  const { home } = useTheme();
  const { rowDirection, textAlign } = useTranslation();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(8,14,28,0.45)', justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="close" />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: home.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 18,
            maxHeight: '88%',
          }}
        >
          <View style={{ flexDirection: rowDirection, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <Text style={{ color: home.textPrimary, fontSize: 17, fontWeight: '700', textAlign }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="close" onPress={onClose} hitSlop={10}>
              <X size={18} color={home.textMuted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ flexDirection: rowDirection, gap: 8, marginTop: 16 }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------ states */

export function EmptyState({ title, description }: { title: string; description?: string }) {
  const { home } = useTheme();
  const { textAlign } = useTranslation();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 26, gap: 6 }}>
      <Text style={{ color: home.textPrimary, fontSize: 14, fontWeight: '600', textAlign }}>{title}</Text>
      {description ? (
        <Text style={{ color: home.textMuted, fontSize: 12, textAlign, maxWidth: 280 }}>{description}</Text>
      ) : null}
    </View>
  );
}

export function Loading() {
  const { home } = useTheme();
  return (
    <View style={{ paddingVertical: 30, alignItems: 'center' }}>
      <ActivityIndicator color={home.accent} />
    </View>
  );
}

/** The quiet label above a figure, and the figure itself. */
export function Figure({ label, value }: { label: string; value: string }) {
  const { home } = useTheme();
  const { textAlign } = useTranslation();
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ color: home.textMuted, fontSize: 11, textAlign }}>{label}</Text>
      <Text style={{ color: home.textPrimary, fontSize: 18, fontWeight: '700', textAlign }}>{value}</Text>
    </View>
  );
}
