/// <reference types="vite/client" />

declare const __GLOBAL_PFP__: string;

interface ImportMetaEnv {
  readonly VITE_GLOBAL_PFP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface PuppyPhoto {
  id: string;
  url: string;
  filename: string;
  name: string;
  folder: string | null;
  width: number | null;
  height: number | null;
  orientation: 'portrait' | 'landscape' | 'square';
  mtimeMs: number;
  size: number;
}

declare module 'virtual:puppies-gallery' {
  const photos: PuppyPhoto[];
  export default photos;
}
