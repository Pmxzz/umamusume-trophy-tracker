/// <reference types="vite/client" />

declare module "*.webp" {
  const src: string;
  export default src;
}

declare module "virtual:highs-wasm" {
  const base64: string;
  export default base64;
}
