// A smaller pool limits the offered length without replacing the visit preference.

export function canSelectQuizLength(size, total, rules) {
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
			throw new Error("Invalid quiz pool total " + total);
		const length =
			rules.length.findLast((size) => size <= Math.min(total, preference)) ??
			Math.min(total, rules.length[0]);
		return { length, durationMs: resolveDuration(seconds, rules) };
	}

	function buildLengthPreference(rules, requested = rules.length[0]) {
		let preference = rules.length.reduce((nearest, size) =>
			Math.abs(size - requested) < Math.abs(nearest - requested)
				? size
				: nearest,
		);
		let seconds = rules.time.chosen;
		const open = (total) =>
			calculateQuizSetup({ total, rules, preference, seconds });
		return {
			open,
			select(total, size) {
				if (!canSelectQuizLength(size, total, rules))
					throw new Error("Unavailable length " + size);
				preference = size;
			},
			selectTime(choice) {
				resolveDuration(choice, rules);
				seconds = choice;
			},
		};
	}
	return { setup: calculateQuizSetup, lengthPreference: buildLengthPreference };
}
