/// <reference types="vite/client" />

import type { PraxisApi } from '../../shared/api'

declare global {
  interface Window {
    api: PraxisApi
  }
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>
  export default component
}

export {}
