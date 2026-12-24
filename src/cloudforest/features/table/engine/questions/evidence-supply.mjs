// A question supply keeps questions with overlapping evidence apart.
export function selectIndependentQuestions({
	questions,
	random,
	answered,
	preferred,
}) {
	return selectIndependentStock(
		questions.toSorted((first, second) => first.id.localeCompare(second.id)),
		random,
		{ answered, preferred },
	);
}

export const countIndependentStock = (cards) =>
	selectIndependentStock(cards).length;

// Card supply groups shared facts before counting or choosing compatible cards.
function findEvidenceConflicts(cards) {
	const byPointer = new Map();
	const conflicts = cards.map(() => new Set());
	for (const [index, card] of cards.entries()) {
		for (const pointer of card.rests_on) {
			const related = byPointer.get(pointer) ?? [];
			for (const other of related) {
				conflicts[index].add(other);
				conflicts[other].add(index);
			}
			related.push(index);
			byPointer.set(pointer, related);
		}
	}
	return conflicts;
}

function* findConflictComponents(conflicts) {
	const unseen = new Set(conflicts.keys());
	for (const first of unseen) {
		const component = [first];
		unseen.delete(first);
		for (const index of component) {
			for (const other of conflicts[index])
				if (unseen.delete(other)) component.push(other);
		}
		yield component;
	}
}

// The stock is always a largest conflict-free collection, because the table's size
// is checked against it; among those, one with more unanswered cards wins, so a
// game meets the questions its player has not answered before the answered ones.
// Count the equally good solutions before choosing a branch so that a tie
// deeper in one branch does not bias the choice of independent stock.
function selectIndependentStock(
	cards,
	random = null,
	{ answered = new Set(), preferred } = {},
) {
	const conflicts = findEvidenceConflicts(cards);
	function calculateIndependentSelection(ids, memo) {
		if (!ids.length)
			return { size: 0, unanswered: 0, preferredCount: 0, count: 1 };
		const key = ids.join(",");
		if (memo.has(key)) return memo.get(key);
		const [first, ...rest] = ids;
		const compatible = rest.filter((index) => !conflicts[first].has(index));
		const included = calculateIndependentSelection(compatible, memo);
		const skipped = calculateIndependentSelection(rest, memo);
		const taken = {
			size: included.size + 1,
			unanswered: included.unanswered + Number(!answered.has(cards[first].id)),
			preferredCount:
				included.preferredCount + Number(Boolean(preferred?.(cards[first]))),
		};
		const comparison =
			taken.size - skipped.size ||
			taken.unanswered - skipped.unanswered ||
			taken.preferredCount - skipped.preferredCount;
		const best = comparison > 0 ? taken : skipped;
		const take = comparison >= 0 ? included.count : 0;
		const skip = comparison <= 0 ? skipped.count : 0;
		const result = { ...best, count: take + skip, take, skip, compatible };
		memo.set(key, result);
		return result;
	}
	const stock = [];
	for (let ids of findConflictComponents(conflicts)) {
		const memo = new Map();
		while (ids.length) {
			const { take, skip, count, compatible } = calculateIndependentSelection(
				ids,
				memo,
			);
			if (take && (!(skip && random) || random() * count < take)) {
				stock.push(cards[ids[0]]);
				ids = compatible;
			} else ids = ids.slice(1);
		}
	}
	return stock;
}
