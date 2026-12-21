// Life OS Mobile — the gate against controls that do nothing
// Standards: NFR-A11Y-002
//
// The b228 build shipped a home screen where every control was a picture of a
// control: the file held one Pressable and no onPress at all. Sixty-nine
// Playwright tests passed, because they run the web app, where those controls
// are real. Nothing in the gate could see the mobile tree.
//
// This can see it. It reads every mobile screen and component as syntax and
// fails on two shapes:
//
//   1. A pressable component (Pressable, Touchable*, Button) with no press
//      handler of any kind.
//   2. Any element that declares itself a control to assistive technology
//      (accessibilityRole button/link/checkbox/switch/tab/radio) without a
//      handler, unless it is a router Link that carries its own destination.
//
// It cannot judge whether a handler does something useful. It can guarantee
// that a control which announces itself as one is wired to something, which is
// exactly what shipped broken.

/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');

function collect(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(path.join(ROOT, dir))) {
    const rel = path.posix.join(dir, entry);
    if (statSync(path.join(ROOT, rel)).isDirectory()) collect(rel, out);
    else if (rel.endsWith('.tsx')) out.push(rel);
  }
  return out;
}

const FILES = [...collect('app'), ...collect('src')].sort();

const PRESSABLES = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'TouchableNativeFeedback',
  'Button',
]);

const CONTROL_ROLES = new Set(['button', 'link', 'checkbox', 'switch', 'tab', 'radio']);

const HANDLERS = new Set([
  'onPress',
  'onLongPress',
  'onPressIn',
  'onPressOut',
  'onValueChange',
  'onOpen',
]);

interface Violation {
  readonly file: string;
  readonly line: number;
  readonly tag: string;
  readonly reason: string;
}

function attributeName(node: ts.JsxAttribute): string {
  return node.name.getText();
}

function literalText(node: ts.Node | undefined): string | null {
  if (!node) return null;
  if (ts.isStringLiteral(node)) return node.text;
  if (ts.isJsxExpression(node) && node.expression && ts.isStringLiteral(node.expression)) {
    return node.expression.text;
  }
  return null;
}

function inspect(file: string): Violation[] {
  const source = readFileSync(path.join(ROOT, file), 'utf8');
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const violations: Violation[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      const attributes = node.attributes.properties.filter(ts.isJsxAttribute);
      const names = new Set(attributes.map(attributeName));
      const hasHandler = [...names].some((name) => HANDLERS.has(name));
      const roleAttr = attributes.find((a) => attributeName(a) === 'accessibilityRole');
      const role = roleAttr ? literalText(roleAttr.initializer) : null;
      const isLink = tag === 'Link' && names.has('href');
      const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;

      if (PRESSABLES.has(tag) && !hasHandler && !isLink) {
        violations.push({ file, line, tag, reason: 'pressable with no press handler' });
      } else if (role !== null && CONTROL_ROLES.has(role) && !hasHandler && !isLink) {
        violations.push({ file, line, tag, reason: `announces accessibilityRole="${role}" with no handler` });
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return violations;
}

describe('every control on a mobile screen is wired to something', () => {
  it('finds no pressable or control-role element without a handler', () => {
    const violations = FILES.flatMap(inspect);
    const report = violations.map((v: Violation) => `${v.file}:${v.line} <${v.tag}> ${v.reason}`).join('\n');
    expect(violations, `dead controls:\n${report}`).toEqual([]);
  });
});
