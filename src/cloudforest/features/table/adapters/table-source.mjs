export const readPlayClock = (clock = performance) => clock.now();

export const buildTableId = (random = crypto) => random.randomUUID();
