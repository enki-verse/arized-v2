declare const __ASSETS__: Record<string, string>; // filled in by astro.config

/**
 * The address of a file in public/models, public/tex or public/light, marked with its contents. Browsers keep these
 * files for a year, and a changed file gets a new address, so nobody sees an old building in a new hall.
 */
export const asset = (path: string) => (__ASSETS__[path] ? `${path}?v=${__ASSETS__[path]}` : path);
