// Reconstruct the family stream lazily when a transition actually needs randomness.
export function buildPositionRandom(table, seeded) {
	let random;
	return () => {
		if (!random) {
			random = seeded(table.seed);
			for (let i = 0; i < table.draws; i++) random();
		}
		table.draws++;
		return random();
	};
}

export function buildShuffledCards(ids, random) {
	const shuffled = [...ids];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
}

export function drawStartingSeat(seats, random) {
	return seats[Math.floor(random() * seats.length)].id;
}

export function buildHandReceipts(seats, size, draw) {
	const receipts = [];
	for (let index = 0; index < size; index++) {
		for (const seat of seats) {
			const id = draw(seat, index);
			if (id !== null && id !== undefined) receipts.push({ seat, id });
		}
	}
	return receipts;
}
