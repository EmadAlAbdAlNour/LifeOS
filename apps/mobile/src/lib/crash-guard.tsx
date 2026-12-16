// Life OS Mobile — Crash guard
//
// A release build that dies before drawing anything tells nobody why: the JS
// error goes to the native log, which a sideloaded APK's owner never sees. This
// installs a global handler for JS errors and an error boundary for render
// errors, and both put the message and the top of the stack on a plain screen
// so a screenshot of the app is a bug report.
//
// It is deliberately dependency-free and rendered outside the theme and
// translation providers: a crash can happen before either is ready, so the
// screen uses fixed colours and fixed English.

import React, { ReactNode, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

export interface CrashReport {
  readonly message: string;
  readonly stack: string;
}

const MAX_STACK_LINES = 8;

function describe(error: unknown): CrashReport {
  const err = error as { message?: string; stack?: string } | null;
  const message = err?.message ? String(err.message) : String(error);
  const stack = String(err?.stack ?? '')
    .split('\n')
    .slice(0, MAX_STACK_LINES)
    .join('\n');
  return { message, stack };
}

let currentCrash: CrashReport | null = null;
const listeners = new Set<(report: CrashReport) => void>();

function publish(report: CrashReport) {
  currentCrash = report;
  listeners.forEach((listener) => listener(report));
}

/**
 * Takes over fatal JS errors. The default handler would terminate the app; ours
 * keeps it alive long enough to paint the screen, which is the whole point.
 * Non-fatal errors are forwarded to whatever handler was there before.
 */
export function installCrashGuard(): void {
  const globalScope = globalThis as unknown as { ErrorUtils?: {
    setGlobalHandler?: (handler: (error: unknown, isFatal?: boolean) => void) => void;
    getGlobalHandler?: () => ((error: unknown, isFatal?: boolean) => void) | undefined;
  } };
  const errorUtils = globalScope.ErrorUtils;

  if (!errorUtils || typeof errorUtils.setGlobalHandler !== 'function') return;

  const previous = typeof errorUtils.getGlobalHandler === 'function' ? errorUtils.getGlobalHandler() : undefined;

  errorUtils.setGlobalHandler((error, isFatal) => {
    publish(describe(error));
    if (!isFatal && previous) previous(error, isFatal);
  });
}

export function CrashScreen({ report }: { report: CrashReport }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#0B0F17',
        paddingTop: 72,
        paddingHorizontal: 20,
        paddingBottom: 32,
      }}
    >
      <ScrollView>
        <Text style={{ color: '#F9FAFB', fontSize: 18, fontWeight: '700', marginBottom: 12 }}>
          Life OS stopped at startup
        </Text>
        <Text selectable style={{ color: '#FCA5A5', fontSize: 14, marginBottom: 16 }}>
          {report.message}
        </Text>
        {report.stack ? (
          <Text selectable style={{ color: '#9CA3AF', fontSize: 11, fontFamily: 'monospace' }}>
            {report.stack}
          </Text>
        ) : null}
        <Text style={{ color: '#6B7280', fontSize: 11, marginTop: 20 }}>
          Screenshot this screen: it names the error the app died on.
        </Text>
      </ScrollView>
    </View>
  );
}

/**
 * Catches render errors, which never reach ErrorUtils, and shows them the same
 * way. Children render as usual until something throws.
 */
export class CrashBoundary extends React.Component<{ children: ReactNode }, { report: CrashReport | null }> {
  state: { report: CrashReport | null } = { report: null };

  static getDerivedStateFromError(error: unknown) {
    return { report: describe(error) };
  }

  componentDidCatch(error: unknown) {
    publish(describe(error));
  }

  render() {
    if (this.state.report) return <CrashScreen report={this.state.report} />;
    return this.props.children;
  }
}

/** Renders the crash screen once a JS error has been reported. */
export function CrashGuard({ children }: { children: ReactNode }) {
  const [report, setReport] = useState<CrashReport | null>(currentCrash);

  useEffect(() => {
    const listener = (next: CrashReport) => setReport(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (report) return <CrashScreen report={report} />;
  return <>{children}</>;
}
