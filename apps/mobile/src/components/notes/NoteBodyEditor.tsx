// Life OS Mobile — the note body, edited as formatted blocks
// Standards: FR-NOTE-001..006, NFR-A11Y-002, FR-I18N-004
//
// The body is a list of blocks, each one rendered the way it will read: a
// heading is bigger and bolder, a bullet has a bullet, a checklist item has a
// checkbox, bold text is bold. Tapping a block turns it into an input that holds
// that block's plain text, so the markers are never on screen. Markdown is what
// is stored; it is parsed on the way in and written back on the way out.
//
// A body always has somewhere to type. The first block of an empty note is a
// paragraph with a placeholder, the space under the last block is a tap target
// that opens a new one, and a block that is being edited takes focus for real:
// the input is focused by the editor rather than left to a tap that the platform
// may have already spent.

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useTheme } from '../../theme';
import { useTranslation } from '../../lib/i18n';
import { Icon } from '../ui/Icon';
import { FormatToolbar, type NoteFormatAction } from './FormatToolbar';
import { keyboardPadding } from '../../lib/keyboard-inset';
import {
  applyInlineStyle,
  appendParagraph,
  blockDirection,
  blockPlainText,
  mergeBlockIntoPrevious,
  replaceBlockText,
  setBlockType,
  splitBlock,
  toggleBlockChecked,
  type InlineRange,
  type NoteBlock,
} from '../../lib/note-blocks';

export interface NoteBodyEditorProps {
  readonly blocks: readonly NoteBlock[];
  readonly onChange: (blocks: NoteBlock[]) => void;
  /** Height of the on-screen keyboard; 0 while it is down. */
  readonly keyboardHeight?: number;
  /** Bottom safe-area inset, so the bar clears the navigation bar. */
  readonly bottomInset?: number;
}

export function NoteBodyEditor({
  blocks,
  onChange,
  keyboardHeight = 0,
  bottomInset = 0,
}: NoteBodyEditorProps) {
  const { colors, spacing, radii } = useTheme();
  const { t, isRTL } = useTranslation();
  const appDirection = isRTL ? 'rtl' : 'ltr';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [lastFocusedId, setLastFocusedId] = useState<string | null>(null);
  const selectionRef = useRef<InlineRange>({ start: 0, end: 0 });
  // A press on the toolbar can take focus off the input before the press lands,
  // which collapses the caret and loses the selection the writer just made. The
  // last real selection is kept for exactly that moment.
  const lastSelectionRef = useRef<InlineRange | null>(null);
  const inputs = useRef(new Map<string, React.ComponentRef<typeof TextInput> | null>());
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  // Where each block sits inside the scrolling body, so the one being edited can
  // be brought above the keyboard instead of under it.
  const offsets = useRef(new Map<string, number>());
  // Set when the next render should put the caret in the block that is opening.
  const pendingFocus = useRef(false);

  useEffect(() => {
    selectionRef.current = { start: 0, end: 0 };
  }, [editingId]);

  const focusBlock = useCallback((blockId: string) => {
    const input = inputs.current.get(blockId);
    if (!input || typeof input.focus !== 'function') return;
    input.focus();
    const y = offsets.current.get(blockId);
    if (typeof y === 'number') {
      // A line of air above the block, so the caret is not against the keyboard.
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
    }
  }, []);

  // A block that opens is a block the writer can type in: the input mounts in
  // this commit, and focus is asked for in the same commit rather than left to
  // the tap. A layout effect means the caret is already in the new block before
  // the next keystroke arrives, which matters when Enter splits a line.
  useLayoutEffect(() => {
    if (!editingId || !pendingFocus.current) return;
    pendingFocus.current = false;
    focusBlock(editingId);
  }, [editingId, focusBlock]);

  const startEditing = useCallback((blockId: string) => {
    // A selection belongs to the block it was made in.
    lastSelectionRef.current = null;
    pendingFocus.current = true;
    setEditingId(blockId);
    setLastFocusedId(blockId);
  }, []);

  /** The empty space under the last block opens a new one, ready to type. */
  const handleEmptySpacePress = useCallback(() => {
    const last = blocks[blocks.length - 1];
    if (last && blockPlainText(last).length === 0) {
      startEditing(last.id);
      return;
    }
    const appended = appendParagraph(blocks);
    pendingFocus.current = true;
    onChange(appended.blocks);
    setEditingId(appended.focusId);
    setLastFocusedId(appended.focusId);
  }, [blocks, onChange, startEditing]);

  const handleTextChange = useCallback(
    (block: NoteBlock, value: string) => {
      lastSelectionRef.current = null;
      const newline = value.indexOf('\n');
      if (newline === -1) {
        onChange(replaceBlockText(blocks, block.id, value));
        return;
      }
      const split = splitBlock(blocks, block.id, newline);
      pendingFocus.current = true;
      onChange(split.blocks);
      setEditingId(split.focusId);
      setLastFocusedId(split.focusId);
    },
    [blocks, onChange]
  );

  const handleKeyPress = useCallback(
    (block: NoteBlock, event: { nativeEvent: { key?: string } }) => {
      if (event.nativeEvent.key !== 'Backspace') return;
      if (blockPlainText(block).length > 0) return;
      const merged = mergeBlockIntoPrevious(blocks, block.id);
      if (!merged) return;
      pendingFocus.current = true;
      onChange(merged.blocks);
      setEditingId(merged.focusId);
      setLastFocusedId(merged.focusId);
    },
    [blocks, onChange]
  );

  const handleFormat = useCallback(
    (action: NoteFormatAction) => {
      const target = editingId ?? lastFocusedId ?? blocks[0]?.id;
      if (!target) return;
      if (action === 'bold' || action === 'italic') {
        // The input itself knows where the selection is; on the web the change
        // event can arrive after the press, so it is read here as well.
        const instance = inputs.current.get(target) as unknown as {
          selectionStart?: number;
          selectionEnd?: number;
        } | null;
        const domSelection =
          Platform.OS === 'web' && typeof document !== 'undefined'
            ? (() => {
                const active = document.activeElement as unknown as {
                  selectionStart?: number;
                  selectionEnd?: number;
                  tagName?: string;
                } | null;
                if (
                  active &&
                  (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT') &&
                  typeof active.selectionStart === 'number' &&
                  typeof active.selectionEnd === 'number'
                ) {
                  return { start: active.selectionStart, end: active.selectionEnd };
                }
                return null;
              })()
            : null;
        const current =
          domSelection ??
          (instance &&
          typeof instance.selectionStart === 'number' &&
          typeof instance.selectionEnd === 'number'
            ? { start: instance.selectionStart, end: instance.selectionEnd }
            : selectionRef.current);
        const range =
          current.start !== current.end
            ? current
            : lastSelectionRef.current ?? current;
        onChange(applyInlineStyle(blocks, target, range, action));
        lastSelectionRef.current = null;
      } else {
        onChange(setBlockType(blocks, target, action));
      }
      // The block leaves its input so the change is visible at once: while a
      // block is being edited its text is plain, and formatting the writer
      // cannot see reads as nothing having happened.
      setEditingId(null);
    },
    [blocks, editingId, lastFocusedId, onChange]
  );

  const bodyStyle = (block: NoteBlock) =>
    block.type === 'heading'
      ? { fontSize: 20, lineHeight: 28, fontWeight: '700' as const }
      : { fontSize: 16, lineHeight: 24 };

  // Each block reads in the direction of its own first strong character, so an
  // Arabic paragraph and an English one can sit in the same note without either
  // of them being laid out backwards.
  const directionOf = (block: NoteBlock) => {
    const direction = blockDirection(block, appDirection);
    return {
      direction,
      textAlign: direction === 'rtl' ? ('right' as const) : ('left' as const),
      writingDirection: direction,
      rowDirection: direction === 'rtl' ? ('row-reverse' as const) : ('row' as const),
    };
  };

  const measure = (blockId: string) => (event: LayoutChangeEvent) => {
    offsets.current.set(blockId, event.nativeEvent.layout.y);
  };

  let numberedIndex = 0;

  return (
    <View
      style={[
        styles.container,
        // Android draws the app behind the keyboard, so the body takes the
        // keyboard's height itself: the block being edited and the bar under it
        // stay on the screen instead of underneath it.
        { paddingBottom: Platform.OS === 'android' ? keyboardPadding(keyboardHeight) : 0 },
      ]}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: spacing[4],
          paddingTop: spacing[2],
          paddingBottom: spacing[6],
        }}
        keyboardShouldPersistTaps="always"
      >
        {blocks.map((block) => {
          const plain = blockPlainText(block);
          const isEditing = editingId === block.id;
          const layout = directionOf(block);
          const ordered = block.type === 'numbered' ? (numberedIndex += 1) : (numberedIndex = 0);
          const isEmpty = plain.length === 0;

          const text = isEditing ? (
            <TextInput
              ref={(instance) => {
                inputs.current.set(block.id, instance);
              }}
              value={plain}
              onChangeText={(value) => handleTextChange(block, value)}
              onSelectionChange={(event) => {
                const selection = event.nativeEvent.selection;
                selectionRef.current = selection;
                if (selection.start !== selection.end) {
                  lastSelectionRef.current = selection;
                }
              }}
              onKeyPress={(event) => handleKeyPress(block, event)}
              onBlur={() => setEditingId((current) => (current === block.id ? null : current))}
              autoFocus
              multiline
              scrollEnabled={false}
              textAlignVertical="top"
              placeholder={t('notes.startWriting')}
              placeholderTextColor={colors.text.tertiary}
              accessibilityLabel={t('notes.noteContent')}
              style={[
                styles.input,
                bodyStyle(block),
                {
                  color: colors.text.primary,
                  textAlign: layout.textAlign,
                  writingDirection: layout.writingDirection,
                },
              ]}
            />
          ) : (
            <Text
              style={[
                bodyStyle(block),
                {
                  color: isEmpty ? colors.text.tertiary : colors.text.primary,
                  textAlign: layout.textAlign,
                  writingDirection: layout.writingDirection,
                },
              ]}
            >
              {isEmpty
                ? t('notes.startWriting')
                : block.spans.map((span, index) => (
                    <Text
                      key={`${block.id}-${index}`}
                      style={{
                        fontWeight: span.bold ? '700' : undefined,
                        fontStyle: span.italic ? 'italic' : undefined,
                        color: block.type === 'checklist' && block.checked ? colors.text.secondary : undefined,
                      }}
                    >
                      {span.text}
                    </Text>
                  ))}
            </Text>
          );

          // The input is never wrapped in the press that opened it: on the phone
          // a touch that lands on a disabled press target does not reach the
          // input inside it.
          const content = isEditing ? (
            <View style={styles.blockPressable}>{text}</View>
          ) : (
            <Pressable
              onPress={() => startEditing(block.id)}
              hitSlop={8}
              style={[styles.blockPressable, isEmpty && styles.emptyBlock]}
              accessibilityRole="button"
              accessibilityLabel={plain || t('notes.startWriting')}
            >
              {text}
            </Pressable>
          );

          if (block.type === 'checklist') {
            return (
              <View
                key={block.id}
                onLayout={measure(block.id)}
                style={[styles.row, { flexDirection: layout.rowDirection, marginTop: spacing[1] }]}
              >
                <Pressable
                  onPress={() => onChange(toggleBlockChecked(blocks, block.id))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: block.checked }}
                  accessibilityLabel={plain || t('notes.formatChecklist')}
                  hitSlop={8}
                  style={[
                    styles.checkbox,
                    {
                      borderColor: block.checked ? colors.action.primary : colors.border.default,
                      backgroundColor: block.checked ? colors.action.primary : 'transparent',
                      borderRadius: radii.sm,
                    },
                  ]}
                >
                  {block.checked ? (
                    <Icon name="check" size={12} color={colors.text.inverse} strokeWidth={3} />
                  ) : null}
                </Pressable>
                {content}
              </View>
            );
          }

          if (block.type === 'bullet' || block.type === 'numbered') {
            return (
              <View
                key={block.id}
                onLayout={measure(block.id)}
                style={[styles.row, { flexDirection: layout.rowDirection, marginTop: spacing[1] }]}
              >
                <Text
                  style={[
                    styles.marker,
                    { color: colors.text.tertiary, textAlign: block.type === 'numbered' ? 'left' : 'center' },
                  ]}
                >
                  {block.type === 'bullet' ? '•' : `${ordered}.`}
                </Text>
                {content}
              </View>
            );
          }

          return (
            <View
              key={block.id}
              onLayout={measure(block.id)}
              style={{ marginTop: block.type === 'heading' ? spacing[2] : 0 }}
            >
              {content}
            </View>
          );
        })}

        {/* Everything under the last block is a way to keep writing: a tap here
            opens the next block at that point and puts the caret in it. */}
        <Pressable
          onPress={handleEmptySpacePress}
          style={styles.emptySpace}
          accessibilityRole="button"
          accessibilityLabel={t('notes.startWriting')}
        />
      </ScrollView>

      <FormatToolbar onFormat={handleFormat} bottomInset={keyboardHeight > 0 ? 0 : bottomInset} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  blockPressable: {
    flex: 1,
  },
  emptyBlock: {
    // An empty paragraph still has to look like a line to tap on.
    minHeight: 40,
    justifyContent: 'center',
  },
  emptySpace: {
    flex: 1,
    minHeight: 160,
  },
  input: {
    flex: 1,
    padding: 0,
    margin: 0,
  },
  row: {
    alignItems: 'flex-start',
    gap: 8,
  },
  marker: {
    fontSize: 16,
    lineHeight: 24,
    minWidth: 18,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
});
