// The right verdict is the only write to an area's ordered answer set.
const ANSWER_PREFIX = "cloudforest.answered.";

export function answers({ areas, store, origin, notice }) {
	const current = new Map(
		Object.entries(areas).map(([area, ids]) => [area, new Set(ids)]),
	);
	const memory = new Map();
	let keepsAnswers = true;

	function access(operation) {
		if (!keepsAnswers) return;
		try {
			operation(store ?? origin.localStorage);
		} catch {
			keepsAnswers = false;
			notice?.();
		}
	}

	function valid(area) {
		if (!current.has(area)) throw new Error("Unknown answer area " + area);
		return current.get(area);
	}

	function answered(area) {
		const admitted = valid(area);
		access((storage) => {
			const text = storage.getItem(ANSWER_PREFIX + area);
			let record;
			try {
				record = JSON.parse(text);
			} catch (error) {
				if (!(error instanceof SyntaxError)) throw error;
			}
			const ids =
				record?.v === 1 && Array.isArray(record.ids) ? record.ids : [];
			memory.set(area, [...new Set(ids.filter((id) => admitted.has(id)))]);
		});
		return [...(memory.get(area) ?? [])];
	}

	function add(area, id) {
		if (!valid(area).has(id))
			throw new Error("Unknown answer " + id + " in " + area);
		const ids = answered(area);
		if (ids.includes(id)) return;
		ids.push(id);
		memory.set(area, ids);
		access((storage) =>
			storage.setItem(ANSWER_PREFIX + area, JSON.stringify({ v: 1, ids })),
		);
	}

	function counts(area) {
		const total = valid(area).size;
		return { total, left: total - answered(area).length };
	}

	return {
		answered,
		add,
		counts,
		histories: (selected) =>
			Object.fromEntries(selected.map((area) => [area, answered(area)])),
	};
}
