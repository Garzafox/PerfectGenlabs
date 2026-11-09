/* The Convex URLs come from the build (Vite puts VITE_* values into the bundle), so the client and the server use the
   same deployment. `npx convex dev` writes them to .env.local; the Dockerfile takes them as build arguments. */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`${name} is not set. Run \`npx convex dev\` once, or pass it to the build.`)
  }
  return value
}

export const convexUrl = () => required('VITE_CONVEX_URL', import.meta.env.VITE_CONVEX_URL as string | undefined)
export const convexSiteUrl = () => required('VITE_CONVEX_SITE_URL', import.meta.env.VITE_CONVEX_SITE_URL as string | undefined)
