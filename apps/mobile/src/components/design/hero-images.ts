import type { ImageSourcePropType } from 'react-native';

/**
 * The hero photograph: two purpose-composed frames, one per breakpoint. The
 * wide frame serves a tablet or desktop-width window, the narrow frame serves a
 * phone. Neither is ever stretched to the other's shape.
 *
 * The files land at apps/mobile/assets/home/. Until then both entries stay null
 * and the hero shows its gradient, which is the same fallback the web banner
 * keeps underneath its image.
 */
export const HERO_IMAGES: {
  desktop: ImageSourcePropType | null;
  mobile: ImageSourcePropType | null;
} = {
  desktop: require('../../../assets/home/hero-desktop.png'),
  mobile: require('../../../assets/home/hero-mobile.png'),
};

/** The phone breakpoint, the same number the web banner's media query uses. */
export const HERO_PHONE_MAX_WIDTH = 899;
