// Life OS Mobile — Reading start for a horizontal scroller
// Standards: FR-I18N-004, NFR-A11Y-005
//
// A horizontal ScrollView mounts at offset 0, and in a right-to-left layout
// offset 0 is the left end while the reading start is the right end. Left
// alone, every horizontal row in Arabic opens with its first item off the
// right edge: the currency chips, the habits filter, the review day strip.
//
// One fix at the component level rather than an offset per screen: scroll to
// the content end once the content is measured, which is the reading start in
// RTL, and do nothing in LTR where offset 0 already is the start.

import React, { useCallback, useRef } from 'react';
import type { ScrollView } from 'react-native';

// The instance type of the component, so the ref is assignable to ScrollView's
// own ref prop.
type ScrollViewHandle = React.ComponentRef<typeof ScrollView>;

export function useRtlScrollStart(isRTL: boolean) {
  const ref = useRef<ScrollViewHandle>(null);

  const onContentSizeChange = useCallback(() => {
    if (!isRTL) return;
    ref.current?.scrollToEnd({ animated: false });
  }, [isRTL]);

  return { ref, onContentSizeChange };
}
