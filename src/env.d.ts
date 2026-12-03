/// <reference types="astro/client" />
declare module "virtual:sunrise-islands" {
  const registry: Record<string, () => Promise<import("react").ComponentType<Record<string, unknown>>>>;
  export default registry;
}
declare module "virtual:sunrise-islands/perf" {
  const registry: Record<string, () => Promise<import("react").ComponentType<Record<string, unknown>>>>;
  export default registry;
}
