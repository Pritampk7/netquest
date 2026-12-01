/**
 * CodeMirror 6 theme + syntax highlighting for the mission editor.
 *
 * Colors are read from the design tokens (CSS variables) so the editor follows
 * the app's light/dark theme instead of shipping a second palette. The language
 * extension is resolved from the mission's editor_language.
 */
import { EditorView } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { python } from '@codemirror/lang-python'
import { yaml } from '@codemirror/lang-yaml'
import type { Extension } from '@codemirror/state'
import type { EditorLanguage } from '@/types/domain'

/** Surface + chrome theme. Everything references a token so themes stay in sync. */
const baseTheme = EditorView.theme(
  {
    '&': {
      color: 'var(--nq-fg)',
      backgroundColor: 'transparent',
      fontSize: '13.5px',
      height: '100%',
    },
    '.cm-scroller': {
      fontFamily: 'var(--nq-ff-mono)',
      lineHeight: '1.65',
      padding: '6px 0 40px',
    },
    '.cm-content': {
      caretColor: 'var(--nq-signal)',
      padding: '0',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--nq-signal)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'color-mix(in srgb, var(--nq-cyan) 24%, transparent)',
    },
    '.cm-gutters': {
      backgroundColor: 'transparent',
      color: 'var(--nq-faint)',
      border: 'none',
      fontFamily: 'var(--nq-ff-mono)',
    },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 12px 0 16px' },
    '.cm-activeLineGutter': {
      backgroundColor: 'transparent',
      color: 'var(--nq-muted)',
    },
    '.cm-activeLine': {
      backgroundColor: 'color-mix(in srgb, var(--nq-fg) 4%, transparent)',
    },
    '.cm-foldPlaceholder': {
      backgroundColor: 'var(--nq-raise)',
      border: 'none',
      color: 'var(--nq-muted)',
    },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: 'color-mix(in srgb, var(--nq-signal) 22%, transparent)',
      color: 'inherit',
      outline: 'none',
    },
  },
  { dark: true },
)

/** Syntax colors drawn from the brand accents so code feels native to the app. */
const highlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword], color: 'var(--nq-violet)' },
  { tag: [t.definitionKeyword, t.operatorKeyword], color: 'var(--nq-violet)' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--nq-cyan)' },
  { tag: [t.definition(t.variableName)], color: 'var(--nq-fg)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--nq-signal)' },
  { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--nq-gold)' },
  { tag: [t.propertyName, t.attributeName], color: 'var(--nq-cyan)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--nq-faint)', fontStyle: 'italic' },
  { tag: [t.operator, t.punctuation, t.separator, t.bracket], color: 'var(--nq-muted)' },
  { tag: [t.typeName, t.className], color: 'var(--nq-cyan)' },
  { tag: [t.variableName], color: 'var(--nq-fg)' },
  { tag: [t.invalid], color: 'var(--nq-danger)' },
  { tag: [t.meta], color: 'var(--nq-muted)' },
])

/** The extension bundle for a given mission language. */
export function editorExtensions(language: EditorLanguage): Extension[] {
  const lang = language === 'yaml' ? yaml() : python()
  return [lang, baseTheme, syntaxHighlighting(highlightStyle), EditorView.lineWrapping]
}
