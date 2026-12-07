const applicationBudget = 500_000
const standaloneVendorBudget = 2_000_000
const standaloneVendors = ['/swagger-ui-dist/', '/elkjs/']

/** Prebundled, route-lazy vendors have a separate budget; application code keeps the stricter cap. */
export function assertClientChunkBudget(name: string, code: string, moduleIds: string[]) {
  const vendorOnly =
    moduleIds.length > 0
    && moduleIds.every(id => id.includes('/node_modules/') || id.startsWith('\0'))
  const standalone =
    vendorOnly && standaloneVendors.some(vendor => moduleIds.some(id => id.includes(vendor)))
  const budget = standalone ? standaloneVendorBudget : applicationBudget
  const bytes = new TextEncoder().encode(code).byteLength

  if (bytes > budget) {
    throw new Error(
      `Client chunk ${name} exceeds its ${budget}-byte ${standalone ? 'standalone vendor' : 'application'} budget (${bytes} bytes). Modules: ${moduleIds.slice(0, 5).join(', ')}`
    )
  }
}
