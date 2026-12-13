export type Shot = { n: number; file: string; width: number; height: number }

declare module 'claude-code' {
  interface PluginState {
    'paste-preview': { shots: Shot[] }
  }
}
