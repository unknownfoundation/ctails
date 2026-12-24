export const readPlayClock = (clock = performance) => clock.now();

export const randomTableSeed = (random = crypto) =>
	random.getRandomValues(new Uint32Array(1))[0];

export const newTableId = (random = crypto) => random.randomUUID();
