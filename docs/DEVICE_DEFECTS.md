# The two device defects, at source level

Both were reported from the Galaxy S25 and neither reproduced in the web export.
This note says what the device did, what the code was doing to cause it, what
changed, and what to look at on the phone.

Commits: `1ceb75c` (ring, accent, first-launch language) and `f859ad1` (hero
frame). File: `apps/mobile/app/(tabs)/index.tsx`.

---

## 1. The hero photograph never painted

**What the phone showed.** The hero card drew its gradient, its greeting and its
quote, and stayed gradient-only. No photograph, no broken-image box, no error.

**What the code did.** The frame was an `Image` filling the card:

```tsx
<Image source={heroImage} resizeMode="cover" style={StyleSheet.absoluteFill} />
```

The web and the device were never drawing the frame the same way. The web branch
is above that line: it paints the frame as a CSS `background-image` on a `View`,
which needs no image measurement at all. The device branch is this `Image`.

`StyleSheet.absoluteFill` is `position: absolute` plus `top/right/bottom/left: 0`
and nothing else: no width, no height. The card it sits in has no fixed height
either; it is sized by its content with `minHeight: 168` and `padding: 16`. So the
frame's box depends entirely on how the Android measure pass resolves an
absolutely positioned image with no explicit size against a card whose height is
decided by its other children. That is the dependency that failed: the frame laid
out with nothing to paint into, while the gradient underneath, a plain surface
with a background colour, kept drawing.

The same style is used twice more on this screen, as the transparent overlay that
centres the `Ring` label. It is fine there because an overlay with no background
and no explicit size still positions its children. It is the painted image that
needs a real box.

The `Image` also kept its default `fadeDuration`, which on Android is a real
animation from transparent to opaque. A fade that starts before the box has a size
has nothing to animate, so the card stays bare even after a later layout pass.

The asset was never missing. The build was opened and the bundled frame was
present in the APK's `res/` (named `fv.png` by the Metro asset hash, byte for byte
the composed frame). This was a layout failure, not a packaging one.

**What changed.**

```tsx
<Image
  source={heroImage}
  resizeMode="cover"
  {...({ fadeDuration: 0 } as object)}
  style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }}
/>
```

The frame now has its own box in both dimensions, so the Android measure pass has
something to fill, and it paints on the first frame instead of fading in.

The same card also stopped handing the phone the wide frame. `HERO_IMAGES` in
`src/components/design/hero-images.ts` holds two composed frames and the screen
picks one by width (`HERO_PHONE_MAX_WIDTH = 899`), so a phone gets the narrow
frame instead of the desktop composition cropped to a phone's shape.

**On the phone.** The hero shows the photograph at the top of Home, both themes,
with the greeting and the quote card legible over it.

---

## 2. The ring collapsed to a dot and its label vanished

**What the phone showed.** The receipt ring drew as a dot with a black label on a
dark card. The web export drew a full arc with a white label.

**What the code did.**

```tsx
<Circle
  ...
  strokeDasharray={`${dash} ${circumference - dash}`}
  transform={`rotate(-90 ${size / 2} ${size / 2})`}
/>
```

- `strokeDasharray` was a single string. The web SVG parser splits it on the space
  and gets two numbers. `react-native-svg` on Android expects the typed array form;
  handed a string it does not parse the pair, the dash pattern collapses, and what
  is left is the round line cap at the arc's start: a dot. The "filled circles"
  that appeared were the same arc drawn at full circumference, the other half of
  the same parse failure.
- The rotation was an SVG `transform` attribute string. The Android renderer wants
  the component's own `rotation`/`origin` props for a `Circle`; the string transform
  is ignored there, so even a correct arc would have started at three o'clock
  instead of twelve.
- The label had no colour at all: `labelColor` did not exist, and the `Text`
  inherited the platform default, which is black, on a dark card.

**What changed.** A numeric dash array, the renderer's own rotation and origin, and
a `labelColor` the screen passes as the card's text colour:

```tsx
strokeDasharray={[dash, Math.max(circumference - dash, 0)]}
rotation={-90}
origin={`${size / 2}, ${size / 2}`}
```

**On the phone.** The ring draws its arc from twelve o'clock clockwise, the arc
length matches the percentage, and the number inside it is readable in both themes.

---

## Also fixed from the same device report

- The accent was cyan in dark and near-black in light on the screens that had not
  been rebuilt yet, because those drew their primary action from the old semantic
  palette rather than the home set. That palette now carries the reference blue
  (#2563EB), so a legacy button sits beside the new ones.
- A fresh install opens Arabic and right-to-left. Arabic is the product's first
  language, an unreadable device locale falls back to it, and the layout direction
  is set before the first screen is drawn.

## What is still unverified

The measure-pass mechanism above is read off the difference between the two
renderers, plus the fact that the asset was present and decodable: both frames are
ordinary 8-bit sRGB PNGs (3200x520 and 1200x400, no alpha, no interlacing), so a
decoder failure is ruled out as the cause. What cannot be reproduced here is the
Android layout pass itself. Both fixes are source-level and both address the
documented cause, but the proof is the phone: a build with these two commits is the
check. If either symptom survives, the next suspects
are named above (for the hero: the measure pass in a card sized by `minHeight`; for
the ring: the `react-native-svg` version's dash parsing), and the build should be
checked against those before anything else is touched.

---

## Known limitation: finance category names are stored in one language

A user's built-in finance categories are written once, at sign-up, in the language
the account was created in (`apps/web/src/app/api/auth/register/route.ts` seeds
them from `DEFAULT_FINANCE_CATEGORIES`, which carries `nameAr` and `nameEn`, and the
row keeps only one `name`). `FinanceCategory` has no second column, so an account
created in Arabic keeps Arabic category names after the app is switched to English.

This build works around it at display time: `localizedCategoryName` in
`apps/mobile/src/lib/finances.ts` maps a stored name that matches a built-in back to
the active language, and leaves a category the user named themselves in their own
words. A test covers both cases.

The real fix is a `name_en` column on `finance_categories` plus a migration and a
backfill of the built-ins. That is a schema change and was deliberately kept out of
this build.
