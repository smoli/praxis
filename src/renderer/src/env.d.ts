/// <reference types="vite/client" />

// Keep this shape in sync with `Api` in src/preload/index.ts (kept inline to
// avoid pulling node/electron types into the web tsconfig).
declare global {
  interface Window {
    api: {
      versions: { electron: string; chrome: string; node: string }
    }
  }
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>
  export default component
}

export {}
