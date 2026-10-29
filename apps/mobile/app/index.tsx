// Life OS Mobile — Root Entry Index
// Standards: Expo Router entry redirect to (tabs)

import React from 'react';
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/(tabs)" />;
}
