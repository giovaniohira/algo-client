/// <reference types="vite/client" />

// Monaco's deep ESM worker entry ships without .d.ts (editor.api2.js is typed via tsconfig paths).
declare module 'monaco-editor/esm/vs/common/workers.js'
