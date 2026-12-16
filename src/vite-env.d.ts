/// <reference types="vite/client" />

declare const __GLOBAL_PFP__: string;

interface ImportMetaEnv {
  readonly VITE_GLOBAL_PFP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
