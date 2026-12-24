// Opening prompts draw entropy at the browser boundary.
export const readSetupSeed = (entropy = globalThis.crypto) =>
	entropy.getRandomValues(new Uint32Array(1))[0];
