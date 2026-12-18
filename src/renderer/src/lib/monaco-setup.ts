import type { Monaco } from '@monaco-editor/react'
import { defineAlgoNordTheme } from './monaco-theme'
import { registerEnhancedPython } from './monaco-python'
import { ensureMonacoLanguage } from './monaco-langs'

type MonacoModule = typeof import('monaco-editor')

let ready = false
let loadPromise: Promise<MonacoModule> | null = null

export async function ensureMonaco(lang = 'python3'): Promise<MonacoModule> {
  if (loadPromise) {
    await ensureMonacoLanguage(monacoLanguage(lang))
    return loadPromise
  }
  loadPromise = (async () => {
    await import('./monaco-workers')
    const monaco = await import('monaco-editor')
    const { loader } = await import('@monaco-editor/react')
    loader.config({ monaco })
    // registerEnhancedPython configures 'python', so its contribution must be registered first
    await ensureMonacoLanguage('python')
    setupMonaco(monaco)
    await ensureMonacoLanguage(monacoLanguage(lang))
    return monaco
  })()
  return loadPromise
}

export function setupMonaco(m: MonacoModule | Monaco): void {
  if (ready) return
  defineAlgoNordTheme(m)
  registerEnhancedPython(m)
  m.editor.setTheme('algo-nord')
  ready = true
}

export function monacoLanguage(lang: string): string {
  if (lang === 'cpp') return 'cpp'
  if (lang === 'golang') return 'go'
  if (lang === 'python3') return 'python'
  return lang
}

export async function ensureMonacoForLang(lang: string): Promise<void> {
  await ensureMonaco(lang)
  await ensureMonacoLanguage(monacoLanguage(lang))
}
