// Life OS Mobile — walk entry (diagnostic, never shipped)
//
// Answers three questions in one install instead of one build each:
//
//   1. Does any of OUR OWN modules kill the process when it is evaluated?
//      The load breadcrumb only ever required third-party packages. expo-router
//      resolves the app directory through Metro's require.context, which is
//      lazy, so no build so far has ever evaluated app/ or src/. This walks
//      every one of those files, one at a time, writing its name to storage
//      before the require and clearing it after.
//
//   2. If the modules are clean, which provider in our root tree kills it?
//      A ladder mounts the real provider stack one layer at a time, outermost
//      first, each level a fresh mount, with the same marker discipline.
//
//   3. If the providers are clean too, does mounting expo-router's real root
//      still die? That is the last step, and it is the only step that needs
//      the native shell.
//
// Every step is resumable: a step that takes the process down leaves its name
// as "pending", the next launch records it as a crash site, skips past it and
// carries on. Ordinary throws are recorded as "threw" and the walk continues.
//
// CI points package.json's "main" at this file for one gradle run and restores
// it before the release build, so the shipped app is untouched.

const React = require('react');
const { AppRegistry, Pressable, ScrollView, Text, View } = require('react-native');
const AsyncStorageModule = require('@react-native-async-storage/async-storage');
const AsyncStorage = AsyncStorageModule.default || AsyncStorageModule;

const MARKER_KEY = 'lifeos.walk.v3';
const MODULE_DELAY_MS = 150;
const LADDER_DELAY_MS = 600;
const MOUNT_DELAY_MS = 400;

// Our own source, in dependency order: pure helpers first, then the services
// that touch native APIs, then theme and context, then the UI kit, then the
// routes. Each entry is a literal require so Metro resolves it at build time.
const MODULES = [
  ['lib/bidi', () => require('./src/lib/bidi')],
  ['lib/enums', () => require('./src/lib/enums')],
  ['lib/plural', () => require('./src/lib/plural')],
  ['lib/checklist', () => require('./src/lib/checklist')],
  ['lib/finances', () => require('./src/lib/finances')],
  ['lib/receipt-format', () => require('./src/lib/receipt-format')],
  ['services/storage', () => require('./src/services/storage')],
  ['services/api', () => require('./src/services/api')],
  ['services/biometrics', () => require('./src/services/biometrics')],
  ['services/notifications', () => require('./src/services/notifications')],
  ['lib/crash-guard', () => require('./src/lib/crash-guard')],
  ['lib/i18n', () => require('./src/lib/i18n')],
  ['theme', () => require('./src/theme')],
  ['context/auth-context', () => require('./src/context/auth-context')],
  ['ui/Badge', () => require('./src/components/ui/Badge')],
  ['ui/Button', () => require('./src/components/ui/Button')],
  ['ui/Card', () => require('./src/components/ui/Card')],
  ['ui/EmptyState', () => require('./src/components/ui/EmptyState')],
  ['ui/FocusCard', () => require('./src/components/ui/FocusCard')],
  ['ui/Icon', () => require('./src/components/ui/Icon')],
  ['ui/Input', () => require('./src/components/ui/Input')],
  ['ui/Modal', () => require('./src/components/ui/Modal')],
  ['ui/ProgressBar', () => require('./src/components/ui/ProgressBar')],
  ['ui/SegmentedControl', () => require('./src/components/ui/SegmentedControl')],
  ['ui/useRtlScrollStart', () => require('./src/components/ui/useRtlScrollStart')],
  ['app/_layout', () => require('./app/_layout')],
  ['app/index', () => require('./app/index')],
  ['app/goals', () => require('./app/goals')],
  ['app/projects', () => require('./app/projects')],
  ['app/(auth)/login', () => require('./app/(auth)/login')],
  ['app/(auth)/register', () => require('./app/(auth)/register')],
  ['app/(tabs)/_layout', () => require('./app/(tabs)/_layout')],
  ['app/(tabs)/index', () => require('./app/(tabs)/index')],
  ['app/(tabs)/review', () => require('./app/(tabs)/review')],
  ['app/(tabs)/tasks', () => require('./app/(tabs)/tasks')],
  ['app/(tabs)/habits', () => require('./app/(tabs)/habits')],
  ['app/(tabs)/finances', () => require('./app/(tabs)/finances')],
  ['app/(tabs)/notes', () => require('./app/(tabs)/notes')],
  ['app/(tabs)/more', () => require('./app/(tabs)/more')],
  ['app/(tabs)/settings', () => require('./app/(tabs)/settings')],
];

// The real root tree, outermost first. Level i mounts everything up to and
// including entry i, so the first level that kills names the layer.
const LADDER = [
  {
    name: 'crash-guard',
    wrap: (node) => React.createElement(require('./src/lib/crash-guard').CrashGuard, null, node),
  },
  {
    name: 'crash-boundary',
    wrap: (node) => React.createElement(require('./src/lib/crash-guard').CrashBoundary, null, node),
  },
  {
    name: 'safe-area',
    wrap: (node) =>
      React.createElement(require('react-native-safe-area-context').SafeAreaProvider, null, node),
  },
  {
    name: 'i18n',
    wrap: (node) =>
      React.createElement(require('./src/lib/i18n').TranslationProvider, null, node),
  },
  {
    name: 'theme',
    wrap: (node) => React.createElement(require('./src/theme').ThemeProvider, null, node),
  },
  {
    name: 'auth',
    wrap: (node) =>
      React.createElement(require('./src/context/auth-context').AuthProvider, null, node),
  },
];

function allSteps() {
  const steps = MODULES.map(([name]) => 'load:' + name);
  LADDER.forEach((level) => steps.push('ladder:' + level.name));
  steps.push('mount');
  return steps;
}

function emptyMarker() {
  return { reached: [], crashed: [], threw: {}, detail: {}, pending: null };
}

function normalize(parsed) {
  if (!parsed || typeof parsed !== 'object') return emptyMarker();
  return {
    reached: Array.isArray(parsed.reached) ? parsed.reached : [],
    crashed: Array.isArray(parsed.crashed) ? parsed.crashed : [],
    threw: parsed.threw && typeof parsed.threw === 'object' ? parsed.threw : {},
    detail: parsed.detail && typeof parsed.detail === 'object' ? parsed.detail : {},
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function describe(error) {
  if (!error) return 'unknown error';
  const text = error.message ? String(error.message) : String(error);
  return text.length > 160 ? text.slice(0, 160) + '…' : text;
}

function buildTree(level) {
  let node = React.createElement(
    View,
    { style: { flex: 1, backgroundColor: '#0B0F17', paddingTop: 72, paddingHorizontal: 20 } },
    React.createElement(
      Text,
      { style: { color: '#F9FAFB', fontSize: 16 } },
      'ladder level rendered: ' + LADDER[level].name
    ),
    React.createElement(
      Text,
      { style: { color: '#9CA3AF', fontSize: 12, marginTop: 8 } },
      'If the app closes here, this provider is the one that kills it.'
    )
  );
  for (let i = level; i >= 0; i -= 1) {
    node = LADDER[i].wrap(node);
  }
  return node;
}

// The driver writes to these as it advances; the component below owns them.
let pushView = () => {};
let pushTree = () => {};
const rootTagRef = { current: null };

function doMount(marker) {
  setTimeout(() => {
    try {
      if (
        typeof AppRegistry.unmountApplicationComponentAtRootTag === 'function' &&
        rootTagRef.current !== null
      ) {
        AppRegistry.unmountApplicationComponentAtRootTag(rootTagRef.current);
      }
    } catch (error) {
      // Not fatal: mounting over a live root is what we do if this is missing.
    }
    try {
      require('expo-router/entry');
      AppRegistry.runApplication('main', {
        rootTag: rootTagRef.current,
        initialProps: {},
      });
    } catch (error) {
      const failed = Object.assign({}, marker, { pending: null });
      failed.threw = Object.assign({}, failed.threw, { mount: describe(error) });
      writeMarker(failed);
      pushView(failed, null);
    }
  }, MOUNT_DELAY_MS);
}

async function drive() {
  const stored = await readMarker();
  const unfinished =
    stored.pending &&
    stored.reached.indexOf(stored.pending) === -1 &&
    stored.crashed.indexOf(stored.pending) === -1
      ? stored.pending
      : null;

  const crashed = unfinished
    ? stored.crashed.concat([unfinished]).filter((value, index, all) => all.indexOf(value) === index)
    : stored.crashed;

  let marker = {
    reached: stored.reached,
    crashed,
    threw: stored.threw,
    detail: stored.detail,
    pending: null,
  };
  await writeMarker(marker);
  pushView(marker, null);

  const steps = allSteps();

  for (let index = 0; index < steps.length; index += 1) {
    const name = steps[index];
    if (marker.crashed.indexOf(name) !== -1) continue;
    if (marker.reached.indexOf(name) !== -1) continue;

    // Armed before the step runs: a death inside it leaves this behind.
    marker = Object.assign({}, marker, { pending: name });
    await writeMarker(marker);
    pushView(marker, name);

    if (name === 'mount') {
      doMount(marker);
      return;
    }

    if (name.indexOf('ladder:') === 0) {
      const level = LADDER.map((entry) => 'ladder:' + entry.name).indexOf(name);
      pushTree(level);
      await sleep(LADDER_DELAY_MS);
      marker = Object.assign({}, marker, {
        pending: null,
        reached: marker.reached.concat([name]),
      });
      await writeMarker(marker);
      pushView(marker, null);
      continue;
    }

    await sleep(MODULE_DELAY_MS);
    const entry = MODULES.filter(([moduleName]) => 'load:' + moduleName === name)[0];
    try {
      if (entry) entry[1]();
      marker = Object.assign({}, marker, {
        pending: null,
        reached: marker.reached.concat([name]),
      });
    } catch (error) {
      marker = Object.assign({}, marker, {
        pending: null,
        threw: Object.assign({}, marker.threw, { [name]: describe(error) }),
      });
    }
    await writeMarker(marker);
    pushView(marker, null);
  }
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
    status === 'done'
      ? 'ok    '
      : status === 'died'
        ? 'DIED  '
        : status === 'threw'
          ? 'threw '
          : '      ';
  return React.createElement(
    View,
    { style: { marginBottom: 6 } },
    React.createElement(
      Text,
      { style: { color, fontSize: 12, fontFamily: 'monospace' } },
      label + name
    ),
    detail
      ? React.createElement(
          Text,
          { style: { color: palette.muted, fontSize: 10, fontFamily: 'monospace', marginLeft: 40 } },
          detail
        )
      : null
  );
}

function WalkScreen(props) {
  const [marker, setMarker] = React.useState(emptyMarker());
  const [current, setCurrent] = React.useState(null);
  const [treeLevel, setTreeLevel] = React.useState(-1);
  const startedRef = React.useRef(false);

  pushView = (next, running) => {
    setMarker(next);
    setCurrent(running);
  };
  pushTree = (level) => {
    setTreeLevel(level);
  };

  React.useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (props && props.rootTag !== undefined && props.rootTag !== null) {
      rootTagRef.current = props.rootTag;
    }
    drive();
  }, []);

  if (treeLevel >= 0) {
    return buildTree(treeLevel);
  }

  const steps = allSteps();
  const finished = !current && marker.crashed.length === 0 && marker.reached.length >= steps.length;

  const reset = () => {
    AsyncStorage.removeItem(MARKER_KEY).catch(() => {});
    setMarker(emptyMarker());
    setCurrent(null);
    setTreeLevel(-1);
    startedRef.current = false;
    drive();
  };

  return React.createElement(
    View,
    { style: { flex: 1, backgroundColor: palette.background, paddingTop: 56, paddingHorizontal: 14 } },
    React.createElement(
      ScrollView,
      null,
      React.createElement(
        Text,
        { style: { color: palette.text, fontSize: 18, fontWeight: '700', marginBottom: 4 } },
        'Life OS walk'
      ),
      React.createElement(
        Text,
        { style: { color: palette.muted, fontSize: 11, marginBottom: 14 } },
        'If this screen disappears, the line marked running is the one that killed the app. Open it again and it names that line in red.'
      ),
      marker.crashed.length > 0
        ? React.createElement(
            Text,
            { style: { color: palette.died, fontSize: 15, fontWeight: '700', marginBottom: 10 } },
            'Killed the app: ' + marker.crashed.join(', ')
          )
        : null,
      finished
        ? React.createElement(
            Text,
            { style: { color: palette.done, fontSize: 14, fontWeight: '700', marginBottom: 10 } },
            'Every module and every provider rendered, then the real app was mounted.'
          )
        : null,
      current
        ? React.createElement(
            Text,
            { style: { color: palette.text, fontSize: 12, marginBottom: 10 } },
            'Running: ' + current
          )
        : null,
      React.createElement(
        View,
        { style: { backgroundColor: palette.card, borderRadius: 10, padding: 12, marginBottom: 14 } },
        steps.map((name) => {
          const status =
            marker.reached.indexOf(name) !== -1
              ? 'done'
              : marker.crashed.indexOf(name) !== -1
                ? 'died'
                : marker.threw[name]
                  ? 'threw'
                  : 'pending';
          return React.createElement(Row, {
            key: name,
            name,
            status,
            detail: marker.threw[name] || marker.detail[name] || '',
          });
        })
      ),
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
            marginBottom: 40,
          },
        },
        React.createElement(Text, { style: { color: palette.muted, fontSize: 14 } }, 'Start over')
      )
    )
  );
}

AppRegistry.registerComponent('main', () => WalkScreen);
