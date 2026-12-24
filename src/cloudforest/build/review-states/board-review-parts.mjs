// Share repeated checkpoint fields across a game's gallery addresses.
import { PAGE_SCREEN, GAME } from "../../consts/game-vocabulary.mjs";
import { buildCollectReviewPosition } from "./collect-review.mjs";
import { buildLadderReviewPosition } from "./ladder-review.mjs";
import { buildFlashReviewPosition } from "./flash-review.mjs";
import { buildPackedReviewPosition } from "./table-reviews.mjs";

const reviewPositionBuilders = {
	[GAME.collect]: buildCollectReviewPosition,
	[GAME.ladder]: buildLadderReviewPosition,
	[GAME.flash]: buildFlashReviewPosition,
};
export function buildBoardReviewParts(rows) {
	const parts = {};
	for (const [game, project] of Object.entries(reviewPositionBuilders)) {
		const fields = {},
			positions = {};
		for (const { state, page } of rows) {
			const query = new URLSearchParams(state);
			if (
				!page.endsWith("/index.html") ||
				query.get("game") !== game ||
				query.has("step") ||
				(!query.has("state") && query.get("screen") !== PAGE_SCREEN.end)
			)
				continue;
			const table = project(query);
			query.sort();
			positions[query.toString()] = buildPackedReviewPosition(table, fields);
		}
		parts["review-" + game] = { fields, positions };
	}
	return parts;
}
