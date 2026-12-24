// A smaller pool limits the offered length without replacing the visit preference.

export function isQuizLengthAvailable(size, total, rules) {
	return !(size > total) && rules.length.includes(size);
}

export function buildQuizSetup(resolveDuration) {
	function calculateQuizSetup({
		total,
		rules,
		seconds = rules.time.chosen,
		preference = rules.length[0],
	}) {
		if (!Number.isSafeInteger(total) || total < 0)
			throw new Error(`Invalid quiz pool total ${total}`);
		const length =
			rules.length.findLast((size) => size <= Math.min(total, preference)) ??
			Math.min(total, rules.length[0]);
		return {
			length,
			durationMs: resolveDuration(seconds, rules),
		};
	}

	return calculateQuizSetup;
}

export function buildQuizPreference(rules, requested = rules.length[0]) {
	const length = rules.length.reduce((nearest, size) =>
		Math.abs(size - requested) < Math.abs(nearest - requested) ? size : nearest,
	);
	return { length, seconds: rules.time.chosen };
}

export function selectQuizLength({ preference, total, length, rules }) {
	if (!isQuizLengthAvailable(length, total, rules))
		throw new Error(`Unavailable length ${length}`);
	return { ...preference, length };
}
