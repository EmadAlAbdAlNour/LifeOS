// Life OS Mobile — breadcrumb entry point
//
// Not the app. This walks the native modules our real bundle pulls in, writing
// a marker to storage before each load and clearing it after. A module that
// kills the process natively leaves the marker behind; the next launch reads it
// back, prints the name, and skips past it to keep walking.
//
// Why it exists: the try/catch probe installed an error handler as the first
// statement of the bundle and still painted nothing — the process died before
// any of our JavaScript ran. A thrown error cannot do that; a native abort can.
// This build does not try to catch anything. It writes a name, loads one
// module, and lets the process die if that module is the one.
//
// The entry imports only react, react-native and AsyncStorage, then renders
// before loading anything else. One launch walks every module that does not
// kill it; each module that does costs one more launch.

const React = require('react');
const { AppRegistry, Pressable, ScrollView, Text, View } = require('react-native');
const AsyncStorageModule = require('@react-native-async-storage/async-storage');
const AsyncStorage = AsyncStorageModule.default || AsyncStorageModule;

const MARKER_KEY = 'lifeos.breadcrumb.v1';
const STEP_DELAY_MS = 700;

// Order is by suspicion, and every step here is a module the real bundle
// actually loads: each one appears in the 4.2 MB bundle we shipped as b98.
// reanimated, worklets and gesture-handler are deliberately absent. Their
// native libraries ship in the APK, but their JavaScript is not in our bundle
// at all - the b98 bundle contains no withTiming, no useSharedValue, no
// runOnUI and no GestureHandlerRootView - so loading them here would test
// code that never runs in the app.
const STEPS = [
  { name: 'screens', load: () => require('react-native-screens') },
  { name: 'safe-area', load: () => require('react-native-safe-area-context') },
  { name: 'svg', load: () => require('react-native-svg') },
  { name: 'secure-store', load: () => require('expo-secure-store') },
  { name: 'local-auth', load: () => require('expo-local-authentication') },
  { name: 'notifications', load: () => require('expo-notifications') },
  { name: 'constants', load: () => require('expo-constants') },
  { name: 'linking', load: () => require('expo-linking') },
  { name: 'expo-core', load: () => require('expo') },
  { name: 'router-entry', load: () => require('expo-router/entry') },
];

function emptyMarker() {
  return { reached: [], crashed: [], pending: null };
}

function normalize(parsed) {
  if (!parsed || typeof parsed !== 'object') return emptyMarker();
  return {
    reached: Array.isArray(parsed.reached) ? parsed.reached : [],
    crashed: Array.isArray(parsed.crashed) ? parsed.crashed : [],
    pending: typeof parsed.pending === 'string' ? parsed.pending : null,
  };
}

function readMarker() {
  return AsyncStorage.getItem(MARKER_KEY)
    .then((raw) => {
      if (!raw) return emptyMarker();
      try {
        return normalize(JSON.parse(raw));
      } catch (error) {
        return emptyMarker();
      }
    })
    .catch(() => emptyMarker());
}

function writeMarker(marker) {
  return AsyncStorage.setItem(MARKER_KEY, JSON.stringify(marker)).catch(() => {});
}

function findStep(name) {
  for (let i = 0; i < STEPS.length; i += 1) {
    if (STEPS[i].name === name) return STEPS[i];
  }
  return null;
}

function nextStep(marker) {
  for (let i = 0; i < STEPS.length; i += 1) {
    const name = STEPS[i].name;
    if (marker.reached.indexOf(name) === -1 && marker.crashed.indexOf(name) === -1) {
      return STEPS[i];
    }
  }
  return null;
}

const palette = {
  background: '#0B0F17',
  card: '#111827',
  text: '#F9FAFB',
  muted: '#9CA3AF',
  done: '#34D399',
  died: '#F87171',
  pending: '#6B7280',
};

function Row({ name, status }) {
  const color =
    status === 'done' ? palette.done : status === 'died' ? palette.died : palette.pending;
  const label = status === 'done' ? 'ok   ' : status === 'died' ? 'DIED ' : '     ';
  return React.createElement(
    Text,
    { style: { color, fontSize: 14, fontFamily: 'monospace', marginBottom: 6 } },
    label + name
  );
}

function BreadcrumbScreen() {
  const [marker, setMarker] = React.useState(emptyMarker());
  const [current, setCurrent] = React.useState(null);
  const [ready, setReady] = React.useState(false);
  const started = React.useRef(false);

  const walk = React.useCallback((startMarker) => {
    const step = nextStep(startMarker);
    if (!step) {
      setCurrent(null);
      return;
    }
    setCurrent(step.name);
    // Written before the load: if the process dies inside the load, this is
    // what the next launch reads back.
    const pending = { reached: startMarker.reached, crashed: startMarker.crashed, pending: step.name };
    writeMarker(pending).then(() => {
      setTimeout(() => {
        step.load();
        const done = {
          reached: startMarker.reached.concat([step.name]),
          crashed: startMarker.crashed,
          pending: null,
        };
        setMarker(done);
        walk(done);
      }, STEP_DELAY_MS);
    });
  }, []);

  React.useEffect(() => {
    readMarker().then((stored) => {
      if (started.current) return;
      started.current = true;
      // A pending step the run never finished is the crash site.
      const crashed =
        stored.pending && stored.reached.indexOf(stored.pending) === -1
          ? stored.crashed.concat([stored.pending]).filter((v, i, a) => a.indexOf(v) === i)
          : stored.crashed;
      const start = { reached: stored.reached, crashed, pending: null };
      setMarker(start);
      setReady(true);
      writeMarker(start).then(() => walk(start));
    });
  }, [walk]);

  const retry = () => {
    const step = findStep(marker.crashed[0]);
    if (!step) return;
    setCurrent(step.name);
    writeMarker({ reached: marker.reached, crashed: marker.crashed, pending: step.name }).then(() => {
      step.load();
    });
  };

  const reset = () => {
    AsyncStorage.removeItem(MARKER_KEY).catch(() => {});
    const fresh = emptyMarker();
    setMarker(fresh);
    setCurrent(null);
  };

  const finished = ready && !current && marker.crashed.length === 0 && !nextStep(marker);
  const firstCrash = marker.crashed.length > 0 ? marker.crashed[0] : null;

  return React.createElement(
    View,
    { style: { flex: 1, backgroundColor: palette.background, paddingTop: 64, paddingHorizontal: 18 } },
    React.createElement(
      ScrollView,
      null,
      React.createElement(
        Text,
        { style: { color: palette.text, fontSize: 19, fontWeight: '700', marginBottom: 4 } },
        'Life OS breadcrumb'
      ),
      React.createElement(
        Text,
        { style: { color: palette.muted, fontSize: 12, marginBottom: 18 } },
        'If this screen disappears, the module named "loading" is the one that killed the app.'
      ),
      marker.crashed.length > 0
        ? React.createElement(
            Text,
            { style: { color: palette.died, fontSize: 15, fontWeight: '700', marginBottom: 12 } },
            'Killed the app: ' + marker.crashed.join(', ')
          )
        : null,
      finished
        ? React.createElement(
            Text,
            { style: { color: palette.done, fontSize: 15, fontWeight: '700', marginBottom: 12 } },
            'Every module loaded. Nothing in this list kills the process on its own.'
          )
        : null,
      current
        ? React.createElement(
            Text,
            { style: { color: palette.text, fontSize: 13, marginBottom: 12 } },
            'Now loading: ' + current
          )
        : null,
      React.createElement(
        View,
        { style: { backgroundColor: palette.card, borderRadius: 10, padding: 14, marginBottom: 18 } },
        STEPS.map((step) =>
          React.createElement(Row, {
            key: step.name,
            name: step.name,
            status:
              marker.reached.indexOf(step.name) !== -1
                ? 'done'
                : marker.crashed.indexOf(step.name) !== -1
                  ? 'died'
                  : 'pending',
          })
        )
      ),
      firstCrash
        ? React.createElement(
            Pressable,
            {
              onPress: retry,
              style: {
                backgroundColor: '#1F2937',
                borderRadius: 8,
                paddingVertical: 12,
                alignItems: 'center',
                marginBottom: 10,
              },
            },
            React.createElement(
              Text,
              { style: { color: palette.text, fontSize: 14 } },
              'Load "' + firstCrash + '" again'
            )
          )
        : null,
      React.createElement(
        Pressable,
        {
          onPress: reset,
          style: {
            borderColor: '#374151',
            borderWidth: 1,
            borderRadius: 8,
            paddingVertical: 12,
            alignItems: 'center',
          },
        },
        React.createElement(Text, { style: { color: palette.muted, fontSize: 14 } }, 'Start over')
      ),
      React.createElement(
        Text,
        { style: { color: palette.muted, fontSize: 11, marginTop: 16, marginBottom: 32 } },
        'Screenshot this screen if it stops advancing.'
      )
    )
  );
}

AppRegistry.registerComponent('main', () => BreadcrumbScreen);
