// A browser draw supplies one unsigned 32-bit seed for a setup or a table.
export const buildRandomTableSeed = (random = globalThis.crypto) =>
	random.getRandomValues(new Uint32Array(1))[0];
