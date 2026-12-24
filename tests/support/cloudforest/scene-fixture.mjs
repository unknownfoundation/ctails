// Exercise the table as it is presented to a player.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { buildScene as sceneOf } from "../../../src/cloudforest/features/table/managers/scene-presentation.mjs";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/pages/scheduled-rules.mjs";

initializePageInputs();

export function tableSceneFor(table, actions = [], events = []) {
	const rule = [lastCardGame, ladder, collect, flash].find(
		(game) => game.id === table.game,
	);
	return sceneOf(table, events, {
		actions,
		rule,
		variants: ruleBook.shared.owlVariants,
	});
}
