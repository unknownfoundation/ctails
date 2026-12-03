// The built page of a product at an address, for the look tests that measure one family component on all four products.
import { pathToFileURL } from 'node:url';

// the debugging port is the caller's to move, so two runs never meet on one port
export const PORT = Number(process.env.LOOK_BROWSER_PORT ?? 9481);
export const SETTLE = 800;
export const PHONE = { width: 360, height: 740, wait: SETTLE };
export const DESKTOP = { width: 1440, height: 900, wait: SETTLE };
export const VIEWS = [PHONE, DESKTOP];

// an address is the built page's path under the product's folder, then its query or its anchor
export function builtAddress(product, address) {
  const [, path, rest = ''] = /^([^?#]*)(.*)$/.exec(address);
  const page = new URL(`../../src/apps/${product}/dist/${product}/${path || 'index.html'}`, import.meta.url);
  return pathToFileURL(page.pathname).href + rest;
}
