export const readSittingSeed = () =>
	crypto.getRandomValues(new Uint32Array(1))[0];
