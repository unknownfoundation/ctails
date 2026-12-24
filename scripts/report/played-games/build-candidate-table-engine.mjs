// Trials own their positions and reuse the pure offer for repeated openings.

import { resolveSelectedOffer } from "../../../src/cloudforest/engine/offer.mjs";
import { buildPositionCopy } from "../../../src/cloudforest/features/table/engine/build-table-actions.mjs";
import { buildTableOperations } from "../../../src/cloudforest/features/table/engine/table.mjs";

export const buildCandidateTableEngine = (inputs) => {
	let recentOffer;
	const ownedTables = new WeakSet();
	const engine = buildTableOperations(inputs, (offerInputs) => {
		const { areas, seats, histories } = offerInputs;
		const key = !Object.keys(histories).length
			? JSON.stringify([areas, seats])
			: null;
		if (key !== null && recentOffer?.key === key) return recentOffer.offer;
		const offer = resolveSelectedOffer(offerInputs);
		if (key !== null) recentOffer = { key, offer };
		return offer;
	});
	return {
		...engine,
		startCandidate(draft, opening) {
			const transition = engine.start(draft, opening);
			if (transition.table) ownedTables.add(transition.table);
			return transition;
		},
		applyTableAction: (position, action, answerStartsAt) =>
			engine.applyTableAction(position, action, {
				copyPosition: buildPositionCopy,
				answerStartsAt,
			}),
		advanceCandidate(position, action) {
			if (!ownedTables.has(position))
				throw new Error("A candidate trial must own its table");
			return engine.applyTableAction(position, action, {
				copyPosition: (owned) => owned,
			});
		},
	};
};
