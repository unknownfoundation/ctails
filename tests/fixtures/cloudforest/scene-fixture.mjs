// Exercise the table as it is presented to a player.
import { PILE_LAYER_COUNT } from "../../../src/cloudforest/config/table-motion.mjs";

import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableScene as buildSceneOf } from "../../../src/cloudforest/features/table/engine/table-scene.mjs";

readPageInputs();

export const tableSceneFor = (table, actions = [], events = []) => {
	const rule = [lastCardGame, ladder, collect, flash].find(
		(game) => game.id === table.game,
	);
	return buildSceneOf(table, events, {
		pileLayerCount: PILE_LAYER_COUNT,
		actions,
		rule,
		variants: ruleBook.shared.owlVariants,
	});
};
