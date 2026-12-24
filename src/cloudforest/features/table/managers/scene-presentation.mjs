// The table's presentation receives its pile limit at composition.
import { countDecksLeft } from "../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../engine/games/game-collect.mjs";
import { buildRankedReportRows, buildPlaces } from "../engine/table-rank.mjs";
import { STATE_QUESTION } from "../../../consts/game-vocabulary.mjs";
import { findOwlPromptKey } from "../engine/owl.mjs";
import { buildBoardScene } from "../engine/table-scene.mjs";
import { PILE_LAYER_COUNT } from "../../../config/table-motion.mjs";

export const buildTableScene = ({
	decksLeft,
	collectStandings,
	rankedReportRows,
	places,
	STATE_QUESTION: stateQuestion,
	tableOwlKey,
}) =>
	buildBoardScene({
		decksLeft,
		collectStandings,
		rankedReportRows,
		places,
		STATE_QUESTION: stateQuestion,
		tableOwlKey,
		pileLayers: PILE_LAYER_COUNT,
	});

export function buildScene(table, events, options) {
	return buildTableScene({
		decksLeft: countDecksLeft,
		collectStandings: buildCollectStandings,
		rankedReportRows: buildRankedReportRows,
		places: buildPlaces,
		STATE_QUESTION,
		tableOwlKey: findOwlPromptKey,
	})(table, events, options);
}
