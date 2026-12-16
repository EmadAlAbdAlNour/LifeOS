// Life OS Mobile — call breadcrumb entry point
//
// Not the app. This walks the native calls our real tree makes while it boots,
// one per launch, writing the step name to storage before the call and clearing
// it after. A step that kills the process natively leaves its name behind; the
// next launch reads it back, prints it, skips past it and keeps walking. The
// last step mounts expo-router's real root with our actual _layout tree, once,
// after the list has walked.
//
// Why it exists: the load breadcrumb walked ten modules and every one of them
// loaded cleanly, so nothing kills us at import time. The death is at mount or
// in the first native call. This build exercises the calls instead of the
// imports: AsyncStorage, the Keystore read through expo-secure-store, the
// biometric probe, the notification permission check, a plain fetch, and then
// the real root.
//
// Ordinary rejections are recorded as "threw" and the walk continues; only a
// step that takes the process down leaves a pending marker.

const React = require('react');
const { AppRegistry, Pressable, ScrollView, Text, View } = require('react-native');
const AsyncStorageModule = require('@react-native-async-storage/async-storage');
const AsyncStorage = AsyncStorageModule.default || AsyncStorageModule;

const MARKER_KEY = 'lifeos.breadcrumb.v2';
const STEP_DELAY_MS = 700;
const CALL_TIMEOUT_MS = 10000;

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'https://emad-lifeos.vercel.app';

function withTimeout(promise, label) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('timed out after ' + CALL_TIMEOUT_MS + 'ms: ' + label));
    }, CALL_TIMEOUT_MS);
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

// Each step is a real call from our startup path, not a bare import.
const STEPS = [
  {
    name: 'async-storage',
    run: async () => {
      const AsyncStorageLib = require('@react-native-async-storage/async-storage').default;
      await AsyncStorageLib.getItem('lifeos_access_token');
      return 'getItem';
    },
  },
  {
    name: 'secure-store',
    run: async () => {
      const SecureStore = require('expo-secure-store');
      const available = await SecureStore.isAvailableAsync();
      await SecureStore.getItemAsync('lifeos_access_token');
      return 'isAvailable=' + String(available);
    },
  },
  {
    name: 'local-auth',
    run: async () => {
      const LocalAuthentication = require('expo-local-authentication');
      const hardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      await LocalAuthentication.supportedAuthenticationTypesAsync();
      return 'hardware=' + String(hardware) + ' enrolled=' + String(enrolled);
    },
  },
  {
    name: 'notifications',
    run: async () => {
      const Notifications = require('expo-notifications');
      const permissions = await Notifications.getPermissionsAsync();
      return 'status=' + String(permissions && permissions.status);
    },
  },
  {
    name: 'fetch',
    run: async () => {
      const response = await fetch(API_BASE, { method: 'GET' });
      return 'http=' + String(response.status);
    },
  },
  {
    name: 'router-mount',
    mount: true,
    run: async () => {
      require('expo-router/entry');
      return 'registered';
    },
  },
];

function emptyMarker() {
  return { reached: [], crashed: [], threw: {}, pending: null, detail: {} };
}

function normalize(parsed) {
  if (!parsed || typeof parsed !== 'object') return emptyMarker();
  return {
    reached: Array.isArray(parsed.reached) ? parsed.reached : [],
    crashed: Array.isArray(parsed.crashed) ? parsed.crashed : [],
    threw: parsed.threw && typeof parsed.threw === 'object' ? parsed.threw : {},
    pending: typeof parsed.pending === 'string' ? parsed.pending : null,
    detail: parsed.detail && typeof parsed.detail === 'object' ? parsed.detail : {},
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

function message(error) {
  if (!error) return 'unknown error';
  const text = error.message ? String(error.message) : String(error);
  return text.length > 120 ? text.slice(0, 120) + '…' : text;
}

const palette = {
  background: '#0B0F17',
  card: '#111827',
  text: '#F9FAFB',
  muted: '#9CA3AF',
  done: '#34D399',
  died: '#F87171',
  threw: '#FBBF24',
  pending: '#6B7280',
};

function Row({ name, status, detail }) {
  const color =
    status === 'done'
      ? palette.done
      : status === 'died'
        ? palette.died
        : status === 'threw'
          ? palette.threw
          : palette.pending;
  const label =
    status === 'done' ? 'ok    ' : status === 'died' ? 'DIED  ' : status === 'threw' ? 'threw ' : '      ';
  return React.createElement(
    View,
    { style: { marginBottom: 8 } },
    React.createElement(
      Text,
      { style: { color, fontSize: 14, fontFamily: 'monospace' } },
      label + name
    ),
    detail
      ? React.createElement(
          Text,
          { style: { color: palette.muted, fontSize: 11, fontFamily: 'monospace', marginLeft: 42 } },
          detail
        )
      : null
  );
}

function BreadcrumbScreen(props) {
  const [marker, setMarker] = React.useState(emptyMarker());
  const [current, setCurrent] = React.useState(null);
  const [ready, setReady] = React.useState(false);
  const started = React.useRef(false);
  const rootTag = React.useRef(props && props.rootTag ? props.rootTag : null);

  const walk = React.useCallback(async (startMarker) => {
    const step = nextStep(startMarker);
    if (!step) {
      setCurrent(null);
      return;
    }
    setCurrent(step.name);
    // Written before the call: if the process dies inside it, this is what the
    // next launch reads back.
    await writeMarker({
      reached: startMarker.reached,
      crashed: startMarker.crashed,
      threw: startMarker.threw,
      detail: startMarker.detail,
      pending: step.name,
    });
    await new Promise((resolve) => setTimeout(resolve, STEP_DELAY_MS));

    const next = {
      reached: startMarker.reached.concat([step.name]),
      crashed: startMarker.crashed,
      threw: startMarker.threw,
      detail: startMarker.detail,
      pending: null,
    };
    try {
      const result = await withTimeout(step.run(), step.name);
      next.detail = Object.assign({}, next.detail, { [step.name]: String(result || 'ok') });
    } catch (error) {
      next.threw = Object.assign({}, next.threw, { [step.name]: message(error) });
    }
    await writeMarker(next);
    setMarker(next);

    if (step.mount) {
      // The real root, mounted once, after the list has walked. The marker is
      // re-armed first so a death here is attributed to the mount.
      await writeMarker({
        reached: next.reached,
        crashed: next.crashed,
        threw: next.threw,
        detail: next.detail,
        pending: step.name,
      });
      setTimeout(() => {
        try {
          AppRegistry.runApplication('main', { rootTag: rootTag.current, initialProps: {} });
        } catch (error) {
          const failed = Object.assign({}, next, { pending: null });
          failed.threw = Object.assign({}, failed.threw, { 'router-mount': message(error) });
          writeMarker(failed);
          setMarker(failed);
        }
      }, 400);
      return;
    }

    walk(next);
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
      const start = Object.assign({}, stored, { crashed, pending: null });
      setMarker(start);
      setReady(true);
      writeMarker(start).then(() => walk(start));
    });
  }, [walk]);

  const retry = () => {
    const step = findStep(marker.crashed[0]);
    if (!step) return;
    setCurrent(step.name);
    writeMarker(Object.assign({}, marker, { pending: step.name })).then(() => {
      step.run().then(
        () => setCurrent(null),
        () => setCurrent(null)
      );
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
    {
      style: { flex: 1, backgroundColor: palette.background, paddingTop: 64, paddingHorizontal: 18 },
    },
    React.createElement(
      ScrollView,
      null,
      React.createElement(
        Text,
        { style: { color: palette.text, fontSize: 19, fontWeight: '700', marginBottom: 4 } },
        'Life OS call breadcrumb'
      ),
      React.createElement(
        Text,
        { style: { color: palette.muted, fontSize: 12, marginBottom: 18 } },
        'If this screen disappears, the step named "running" is the one that killed the app.'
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
            'Every call completed. Nothing here kills the process on its own.'
          )
        : null,
      current
        ? React.createElement(
            Text,
            { style: { color: palette.text, fontSize: 13, marginBottom: 12 } },
            'Running: ' + current
          )
        : null,
      React.createElement(
        View,
        {
          style: { backgroundColor: palette.card, borderRadius: 10, padding: 14, marginBottom: 18 },
        },
        STEPS.map((step) => {
          const status =
            marker.reached.indexOf(step.name) !== -1
              ? 'done'
              : marker.crashed.indexOf(step.name) !== -1
                ? 'died'
                : marker.threw[step.name]
                  ? 'threw'
                  : 'pending';
          const detail = marker.threw[step.name] || marker.detail[step.name] || '';
          return React.createElement(Row, { key: step.name, name: step.name, status, detail });
        })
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
              'Run "' + firstCrash + '" again'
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
        'The last step mounts the real app. Screenshot this screen if it stops advancing.'
      )
    )
  );
}

AppRegistry.registerComponent('main', () => BreadcrumbScreen);
