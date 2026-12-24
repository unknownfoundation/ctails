// Reconstruct the family stream lazily when a transition actually needs randomness.
export const TABLE_SEED_RANGE = 4294967296;

export const buildPositionRandom = (tablePosition, seeded) => {
	let random;
	return () => {
		if (!random) {
			random = seeded(tablePosition.seed);
			for (let i = 0; i < tablePosition.draws; i++) random();
		}
		tablePosition.draws++;
		return random();
	};
};

export const buildShuffledCards = (ids, random) => {
	const shuffled = [...ids];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
};

export const drawStartingSeat = (seats, random) => {
	return seats[Math.floor(random() * seats.length)].id;
};

export const buildHandReceipts = (seats, size, draw) => {
	const receipts = [];
	for (let index = 0; index < size; index++) {
		for (const seat of seats) {
			const id = draw(seat, index);
			receipts.push({ seat, id });
		}
	}
	return receipts;
};

export const calculateMixedSeed = (seed, offset) => (seed ^ offset) >>> 0;
