// Life OS Mobile — probe entry point
//
// Not the app. This wraps the real entry in a try/catch so a build can tell us
// why the app dies before anything paints.
//
// The crash guard inside app/_layout.tsx cannot help if the failure happens
// while our bundle is being evaluated: the module body that installs it never
// runs. This entry installs the handler first, then loads expo-router's entry
// inside a try. If the import throws, the throw is caught here and the same
// plain error screen is registered under the component name the shell asks for.
//
// CI points package.json's "main" at this file for one build, then restores it.

const React = require('react');
const { AppRegistry, ScrollView, Text, View } = require('react-native');

const MAX_STACK_LINES = 12;

let failure = null;

function describe(error) {
  const message = error && error.message ? String(error.message) : String(error);
  const stack = String((error && error.stack) || '')
    .split('\n')
    .slice(0, MAX_STACK_LINES)
    .join('\n');
  return { message, stack };
}

function ErrorScreen() {
  const report = failure || { message: 'Unknown failure', stack: '' };
  return React.createElement(
    View,
    { style: { flex: 1, backgroundColor: '#0B0F17', paddingTop: 72, paddingHorizontal: 20 } },
    React.createElement(
      ScrollView,
      null,
      React.createElement(
        Text,
        { style: { color: '#F9FAFB', fontSize: 18, fontWeight: '700', marginBottom: 12 } },
        'Life OS failed to start'
      ),
      React.createElement(
        Text,
        { style: { color: '#FCA5A5', fontSize: 14, marginBottom: 16 } },
        report.message
      ),
      report.stack
        ? React.createElement(
            Text,
            { style: { color: '#9CA3AF', fontSize: 11, fontFamily: 'monospace' } },
            report.stack
          )
        : null,
      React.createElement(
        Text,
        { style: { color: '#6B7280', fontSize: 11, marginTop: 20 } },
        'Screenshot this screen: it names the error the app died on.'
      )
    )
  );
}

// Installed before anything else loads, so a fatal error raised by another
// module during evaluation is recorded rather than terminating the process.
const globalScope = globalThis;
if (globalScope.ErrorUtils && typeof globalScope.ErrorUtils.setGlobalHandler === 'function') {
  const previous = typeof globalScope.ErrorUtils.getGlobalHandler === 'function'
    ? globalScope.ErrorUtils.getGlobalHandler()
    : undefined;
  globalScope.ErrorUtils.setGlobalHandler((error, isFatal) => {
    failure = describe(error);
    if (!isFatal && previous) previous(error, isFatal);
  });
}

try {
  require('expo-router/entry');
} catch (error) {
  failure = describe(error);
}

if (failure) {
  AppRegistry.registerComponent('main', () => ErrorScreen);
}
