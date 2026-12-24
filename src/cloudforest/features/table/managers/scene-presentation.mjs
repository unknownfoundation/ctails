// The table's presentation receives its pile limit at composition.
import { countDecksLeft } from "../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../engine/games/game-collect.mjs";
import { buildRankedReportRows, assignPlaces } from "../engine/table-rank.mjs";
import { STATE_QUESTION } from "../../../consts/game-vocabulary.mjs";
import { findOwlPromptKey } from "../engine/owl.mjs";
import { createBoardScene } from "../engine/table-scene.mjs";
import { PILE_LAYERS } from "../../../config/table-motion.mjs";

export const buildTableScene = ({
	decksLeft,
	collectStandings,
	rankedReportRows,
	places,
	STATE_QUESTION,
	tableOwlKey,
}) =>
	createBoardScene({
		decksLeft,
		collectStandings,
		rankedReportRows,
		places,
		STATE_QUESTION,
		tableOwlKey,
		pileLayers: PILE_LAYERS,
	});

export function buildScene(table, events, options) {
	return buildTableScene({
		decksLeft: countDecksLeft,
		collectStandings: buildCollectStandings,
		rankedReportRows: buildRankedReportRows,
		places: assignPlaces,
		STATE_QUESTION,
		tableOwlKey: findOwlPromptKey,
	})(table, events, options);
}
