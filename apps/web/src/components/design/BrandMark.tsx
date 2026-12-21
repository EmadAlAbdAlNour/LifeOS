// Life OS Web — the brand mark
// Standards: brand-assets/README.md §3
//
// The mark from packages/brand-assets/svg/symbol-light.svg, drawn at the same
// geometry the mobile app draws: spine, base turn, harmonic node, dashed bridge
// and accent point. It replaces a rounded blue square with a tick, which was a
// placeholder that shipped in the sidebar and in the phone header.
//
// The horizontal lockup is not used at header height on purpose: its wordmark
// lands around 8px beside 20px text, so the header keeps the mark and sets the
// product name as text.

export function BrandMark({ size = 36, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="LifeOS"
      focusable="false"
    >
      <defs>
        <linearGradient id="lifeos-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="lifeos-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id="lifeos-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="24" y="20" width="22" height="56" rx="11" fill="url(#lifeos-cyan-grad)" />
      <path
        d="M 24 66 A 11 11 0 0 1 46 66 L 46 75 L 85 75 A 11 11 0 0 1 85 97 L 35 97 A 11 11 0 0 1 24 86 Z"
        fill="url(#lifeos-cyan-grad)"
      />
      <circle cx="78" cy="40" r="11" fill="url(#lifeos-accent-grad)" />
      <path
        d="M 52 40 L 67 40"
        stroke="url(#lifeos-blue-grad)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray="0.5 8"
      />
      {/* The two shipped variants differ only here: symbol-light puts a white
          point on the bar, symbol-dark a navy one. */}
      <circle cx="85" cy="86" r="4.5" fill={dark ? '#0B0F17' : '#FFFFFF'} />
    </svg>
  );
}
