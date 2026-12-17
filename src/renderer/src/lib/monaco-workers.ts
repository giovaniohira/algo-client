import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'

// ponytail: no ts.worker — syntax highlighting only; saves ~80–120 MB at runtime
self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker()
  }
}
