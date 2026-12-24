import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";

const engines = { "last-card": lastCardGame, collect, ladder, flash };

const forestEngine = (game) => {
	return tableEngine({
		game: engines[game],
		rule: ruleBook.games[game],
		shared: ruleBook.shared,
		cards: forest.cards,
		areaOrder: forest.parts.map((part) => part.id),
		seeded: buildSeededRandom,
		fingerprint: forest.fingerprint,
	});
};

const readNames = async (page, table) => {
	return await page.read(
		(ids) =>
			Object.fromEntries(
				ids.map((id) => [
					id,
					document.querySelector(`.seat[data-seat="${id}"] .who b`).textContent,
				]),
			),
		table.seats.map((seat) => seat.id),
	);
};

export { forestEngine, readNames };
