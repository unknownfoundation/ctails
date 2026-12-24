export const readPlayClock = (clock = performance) => clock.now();

export const buildRandomTableSeed = (random = crypto) =>
	random.getRandomValues(new Uint32Array(1))[0];

export const buildTableId = (random = crypto) => random.randomUUID();
