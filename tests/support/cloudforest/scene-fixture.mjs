// Exercise the table as it is presented to a player.
import { startPageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { buildScene as buildSceneOf } from "../../../src/cloudforest/features/table/managers/scene-presentation.mjs";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/pages/scheduled-rules.mjs";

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
