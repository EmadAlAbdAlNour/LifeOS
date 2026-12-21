// Life OS Mobile — the brand mark
// Standards: brand-assets/README.md §3
//
// The mark from packages/brand-assets/svg/symbol-light.svg, drawn with the same
// geometry: the vertical spine, the base turn, the harmonic node, the dashed
// bridge and the accent point. It replaces a rounded square with a tick, which
// was a placeholder that shipped.
//
// The horizontal lockup is not used here on purpose: at header height (22-26px)
// its wordmark lands around 8px, below the size the header's own text sets, so
// the header keeps the mark and sets "LifeOS" as text beside it.

import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export function BrandMark({ size = 22, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityRole="image" accessibilityLabel="LifeOS">
      <Defs>
        <LinearGradient id="lifeos-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#38BDF8" />
          <Stop offset="60%" stopColor="#0EA5E9" />
          <Stop offset="100%" stopColor="#0284C7" />
        </LinearGradient>
        <LinearGradient id="lifeos-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#0284C7" />
          <Stop offset="100%" stopColor="#0369A1" />
        </LinearGradient>
        <LinearGradient id="lifeos-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#E0F2FE" />
          <Stop offset="100%" stopColor="#38BDF8" />
        </LinearGradient>
      </Defs>
      {/* Vertical spine */}
      <Rect x="24" y="20" width="22" height="56" rx="11" fill="url(#lifeos-cyan-grad)" />
      {/* Base turn */}
      <Path
        d="M 24 66 A 11 11 0 0 1 46 66 L 46 75 L 85 75 A 11 11 0 0 1 85 97 L 35 97 A 11 11 0 0 1 24 86 Z"
        fill="url(#lifeos-cyan-grad)"
      />
      {/* Harmonic node */}
      <Circle cx="78" cy="40" r="11" fill="url(#lifeos-accent-grad)" />
      {/* Bridge */}
      <Path
        d="M 52 40 L 67 40"
        stroke="url(#lifeos-blue-grad)"
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeDasharray="0.5 8"
      />
      {/* Accent point */}
      {/* symbol-light carries a white point, symbol-dark a navy one. */}
      <Circle cx="85" cy="86" r="4.5" fill={dark ? '#0B0F17' : '#FFFFFF'} />
    </Svg>
  );
}
