declare module 'cloudflare:workers' {
  /** 回應送出後繼續把 promise 跑完 */
  export function waitUntil(promise: Promise<unknown>): void;
}
