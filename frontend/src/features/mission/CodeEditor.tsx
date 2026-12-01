/**
 * CodeMirror 6 editor wrapper. Default-exported so the route can lazy-load it —
 * CodeMirror is heavy and should never sit in the initial bundle.
 */
import { useMemo } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import type { EditorLanguage } from '@/types/domain'
import { editorExtensions } from './editorSetup'

interface CodeEditorProps {
  value: string
  onChange: (next: string) => void
  language: EditorLanguage
  readOnly?: boolean
}

export default function CodeEditor({ value, onChange, language, readOnly = false }: CodeEditorProps) {
  const extensions = useMemo(() => editorExtensions(language), [language])

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      editable={!readOnly}
      readOnly={readOnly}
      height="100%"
      theme="none"
      basicSetup={{
        lineNumbers: true,
        foldGutter: false,
        highlightActiveLine: true,
        highlightActiveLineGutter: true,
        autocompletion: false,
        bracketMatching: true,
        closeBrackets: true,
        indentOnInput: true,
        tabSize: 4,
      }}
      style={{ height: '100%' }}
    />
  )
}
