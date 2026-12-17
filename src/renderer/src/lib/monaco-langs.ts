const LOADERS: Record<string, () => Promise<unknown>> = {
  python: () => import('monaco-editor/esm/vs/basic-languages/python/python.contribution.js'),
  javascript: () => import('monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js'),
  typescript: () => import('monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js'),
  java: () => import('monaco-editor/esm/vs/basic-languages/java/java.contribution.js'),
  cpp: () => import('monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js'),
  go: () => import('monaco-editor/esm/vs/basic-languages/go/go.contribution.js'),
  rust: () => import('monaco-editor/esm/vs/basic-languages/rust/rust.contribution.js')
}

const loaded = new Set<string>()

export async function ensureMonacoLanguage(langId: string): Promise<void> {
  if (loaded.has(langId)) return
  const load = LOADERS[langId]
  if (!load) return
  await load()
  loaded.add(langId)
}
