# Life OS — Physical Device Accessibility Checklist

This checklist defines the physical device verification protocols for Life OS native Android and web interfaces, ensuring strict compliance with **WCAG 2.1 Level AA** standards, **FR-I18N-001..008**, and mobile native usability guidelines.

---

## 1. Screen Reader Support (TalkBack / VoiceOver)

- [ ] **Accessibility Labels**: Every interactive icon, IconButton, and non-text control has an explicit, localized `accessibilityLabel`.
- [ ] **Accessibility Roles**: Buttons declare `accessibilityRole="button"`, links declare `accessibilityRole="link"`, headings declare `accessibilityRole="header"`.
- [ ] **Reading Order**: Logical focus traversal order follows content flow (Top-to-Bottom, LTR in English, RTL in Arabic).
- [ ] **State Announcements**: Active tabs, toggle switches, and expansion panels announce their current state (e.g., "checked", "expanded").
- [ ] **Modal Traversal**: Dialogs and bottom sheets trap screen reader focus while open and restore focus to trigger upon dismissal.

---

## 2. Touch Target Dimensions & Spatial Hitboxes

- [ ] **Minimum Hitbox Size**: All interactive elements satisfy minimum touch target dimensions:
  - Android: Minimum **48 × 48 dp** (Google Material standard).
  - Web / iOS: Minimum **44 × 44 pt** (Apple HIG standard).
- [ ] **Hit Slop Padding**: Icon buttons with compact visual bounds apply `hitSlop` or internal padding to meet the 48dp threshold.
- [ ] **Interactive Spacing**: Adjacent buttons and interactive controls maintain a minimum separation of **8 dp** to prevent accidental activation.

---

## 3. Dynamic Font Scaling (System Accessibility Settings)

- [ ] **Text Scaling Resilience**: When Android system font size is set to **Largest (130%–200%)**:
  - Labels and body copy expand without clipping or truncation.
  - Multi-line wrapping is enabled (`numberOfLines` unbounded or set to flexible thresholds).
  - Navigation bars and action buttons remain legible and functional.
- [ ] **Flex Container Sizing**: Containers use `minHeight` rather than fixed `height` to accommodate enlarged text.

---

## 4. Dual Localization & RTL Layout Mirroring (Arabic / English)

- [ ] **Layout Direction**:
  - English interface renders with strict Left-to-Right (`dir="ltr"`) layout.
  - Arabic interface renders with strict Right-to-Left (`dir="rtl"`) layout.
- [ ] **Directional Mirroring**:
  - Navigation bars, drawers, and form labels mirror horizontally.
  - Back chevrons (`ChevronLeft` / `ChevronRight`) mirror according to reading direction.
- [ ] **Bidi Text Isolation**:
  - Mixed Arabic and Latin text, email addresses, numbers, and currency codes (`USD`, `EGP`, `SYP`) are isolated using `<bdi>` or Unicode directional markers to prevent incorrect numeral reversal.
- [ ] **No Hardcoded Strings**: All labels, placeholders, validation alerts, and toasts originate from the localized dictionaries (`en.json` and `ar.json`).

---

## 5. Visual Contrast & Color Tokens (Light & Dark Themes)

- [ ] **WCAG 2.1 Level AA Contrast**:
  - Normal text (< 18pt / 24px) maintains a contrast ratio of at least **4.5:1** against canvas and surface backgrounds.
  - Large text (≥ 18pt / 24px or bold ≥ 14pt) and UI components/borders maintain a contrast ratio of at least **3.0:1**.
- [ ] **Semantic Token Exclusivity**: Zero hardcoded hex or RGB literals exist in components; all colors reference `@lifeos/design-tokens`.
- [ ] **Theme Switching**: Toggling between Light, Dark, and System modes preserves contrast ratios across all view hierarchies.

---

## 6. Motion & Vestibular Restraint

- [ ] **High-Frequency Restraint**: Tabs, forms, command inputs, and daily check-ins execute with zero unnecessary animation.
- [ ] **Sub-300ms Budget**: Standard screen transitions and status transitions do not exceed 300ms.
- [ ] **Reduced Motion**: System "Remove animations" setting disables or simplifies transitions to instant opacity cuts.

