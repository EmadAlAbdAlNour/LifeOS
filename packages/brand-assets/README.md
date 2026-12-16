# Life OS — Brand Identity & Design System Specification

## 1. Brand Concept & Rationale

Life OS represents personal clarity, deliberate structure, and continuous improvement. The visual identity avoids generic productivity clichés (leaves, gears, checkmarks, calendars) in favor of a clean, timeless geometric brand mark inspired by the letter **L**.

The mark embodies **"The Connected Life Path"**:
- **Vertical Stem**: Structural stability, grounding habits, and intentional daily focus.
- **Horizontal Horizon**: Forward momentum, measurable execution, and milestone achievement across personal domains.
- **Harmonic Node & System Bridge**: Personal life balance, linking habits, goals, projects, and finances into one unified operating system.

## 2. Color Palette & Semantic Tones

- **Canvas Navy**: `#0B0F17` (Deep, focused darkness without harshness)
- **Surface Elevation**: `#161E2E` (Layered slate depth)
- **Active Cyan / Sky**: `#38BDF8` (Vibrant digital clarity)
- **Core Blue**: `#0EA5E9` → `#0284C7` (Grounded trust and stability)
- **Light Canvas**: `#F8F9FA` (High-clarity paper-like neutrality)
- **Light Text Primary**: `#111827` (Satisfies WCAG 2.1 Level AA contrast > 16:1)

## 3. Brand Assets Directory Structure

```
packages/brand-assets/
├── svg/
│   ├── symbol.svg                     # Primary standalone mark (Dark background)
│   ├── symbol-dark.svg                # Dark theme standalone mark
│   ├── symbol-light.svg               # Light theme standalone mark
│   ├── symbol-mono-dark.svg           # High-contrast monochrome (white on dark)
│   ├── symbol-mono-light.svg          # High-contrast monochrome (slate on light)
│   ├── logo-horizontal.svg            # Horizontal brand lockup (Mark + Life OS wordmark)
│   ├── logo-horizontal-dark.svg       # Horizontal lockup for dark surfaces
│   ├── logo-horizontal-light.svg      # Horizontal lockup for light surfaces
│   ├── adaptive-icon.svg              # Android Adaptive Icon safe-zone SVG
│   ├── launcher-icon.svg              # Full launcher icon SVG with canvas background
│   └── splash.svg                     # Mobile splash screen layout SVG
└── png/
    ├── icon-1024.png                  # Master 1024x1024 launcher & store icon
    ├── adaptive-icon.png              # Android adaptive icon foreground (1024x1024)
    ├── splash.png                     # Splash screen image (1080x1920)
    ├── apple-touch-icon-180.png       # Apple touch icon (180x180)
    ├── favicon-32.png                 # Browser tab favicon (32x32)
    ├── favicon-16.png                 # Browser tab favicon (16x16)
    └── favicon.ico                    # Multi-resolution ICO container
```

## 4. Platform Asset Integrations

- **Web Application (`apps/web/public/`)**:
  - `favicon.ico`, `icon.png`, `icon.svg`, `apple-icon.png`, `logo.svg`, `logo-horizontal.svg`
  - Configured via Next.js metadata and viewport in `apps/web/src/app/layout.tsx`.
- **Mobile Application (`apps/mobile/assets/`)**:
  - `icon.png`, `adaptive-icon.png`, `splash.png`
  - Configured in `apps/mobile/app.json` under `expo.icon`, `expo.splash`, and `expo.android.adaptiveIcon`.

