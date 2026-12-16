'use client';

import { createElement, type ReactNode } from 'react';

/**
 * One place for text the user typed or named: project, goal, task and note
 * titles, tags, category, budget and savings names.
 *
 * A title can mix scripts - "كتابة وصف عربي لـ V500PRO" - and the bidi
 * algorithm reorders a Latin run inside an Arabic sentence unless that run is
 * isolated from its surroundings. <bdi> does exactly that: the value becomes
 * its own run, its base direction comes from its own first strong character,
 * and inside it the text keeps the order it was typed in. Both directions need
 * it, Arabic inside Latin as much as Latin inside Arabic.
 *
 * This is isolation only. The text itself goes in unchanged - no rewriting, no
 * reordering, no formatter - so what the user typed is what is rendered.
 *
 * Written with createElement rather than JSX so a plain node test can render it
 * without a JSX transform.
 */
export function DataText({ children, className }: { children: ReactNode; className?: string }) {
  return createElement('bdi', className ? { className } : null, children);
}
