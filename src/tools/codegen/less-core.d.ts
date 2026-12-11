// Lõi của LESS (không phụ thuộc DOM hay Node) — gói `less` chỉ kèm kiểu cho bản đầy đủ.
declare module 'less/lib/less/index.js' {
  interface LessCore {
    render(input: string, options?: { compress?: boolean; math?: string }): Promise<{ css: string }>
    PluginLoader: unknown
  }
  export default function createLess(environment: object, fileManagers: unknown[]): LessCore
}

declare module 'less/lib/less/environment/abstract-plugin-loader.js' {
  const AbstractPluginLoader: unknown
  export default AbstractPluginLoader
}
