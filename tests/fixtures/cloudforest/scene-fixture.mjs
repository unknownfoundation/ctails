// Exercise the table as it is presented to a player.
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { buildScene as buildSceneOf } from "../../../src/cloudforest/features/table/managers/scene-presentation.mjs";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";

startPageInputs();

export function tableSceneFor(table, actions = [], events = []) {
	const rule = [lastCardGame, ladder, collect, flash].find(
		(game) => game.id === table.game,
	);
	return buildSceneOf(table, events, {
		actions,
		rule,
		variants: ruleBook.shared.owlVariants,
	});
}
