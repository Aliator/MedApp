/**
 * Where the other demo is, worked out from this build's base (Vite's `base`, `import.meta.env.BASE_URL`): the light
 * demo is at the site's base (`/MedApp/`) and the full demo in its `full/` folder (`/MedApp/full/`,
 * `scripts/assemble-pages.mjs`). So each finds the other on any Pages host, and in a local preview of the assembled site.
 * The login pages link there with a full load: they're separate apps.
 */
const FULL_DEMO_FOLDER = 'full/';

const withSlash = (base: string) => (base.endsWith('/') ? base : `${base}/`);

/** The full demo's address, from the light demo's base (`/MedApp/` → `/MedApp/full/`). */
export function fullDemoUrl(base: string = import.meta.env.BASE_URL): string {
  return `${withSlash(base)}${FULL_DEMO_FOLDER}`;
}

/** The light demo's address, from the full demo's base (`/MedApp/full/` → `/MedApp/`). */
export function lightDemoUrl(base: string = import.meta.env.BASE_URL): string {
  const own = withSlash(base);
  return own.endsWith(`/${FULL_DEMO_FOLDER}`) ? own.slice(0, -FULL_DEMO_FOLDER.length) : own;
}
