// Life OS Mobile — minimal entry point
//
// Not the app. This exists so a build can answer one question: does the native
// shell start on a device at all? It registers the same component name the
// shell asks for ("main") and renders one line of text with no router, no
// providers, no theme, no i18n, no auth and no fonts.
//
// CI points package.json's "main" at this file for one build only, then puts it
// back, so the shipped app is unaffected.

const React = require('react');
const { AppRegistry, Text, View } = require('react-native');

function MinimalApp() {
  return React.createElement(
    View,
    {
      style: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0B0F17',
        padding: 24,
      },
    },
    React.createElement(
      Text,
      { style: { color: '#F9FAFB', fontSize: 18, textAlign: 'center' } },
      'Life OS minimal entry is running'
    ),
    React.createElement(
      Text,
      { style: { color: '#9CA3AF', fontSize: 12, textAlign: 'center', marginTop: 12 } },
      'The native shell started and rendered React. The app code is not loaded.'
    )
  );
}

AppRegistry.registerComponent('main', () => MinimalApp);
