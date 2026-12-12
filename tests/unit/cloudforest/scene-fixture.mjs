// Exercise the table as it is presented to a player.
import { buildScene as sceneOf } from "../../../src/cloudforest/managers/table/table-scene.mjs";
import { ruleBook } from "../../../src/cloudforest/build/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";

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
