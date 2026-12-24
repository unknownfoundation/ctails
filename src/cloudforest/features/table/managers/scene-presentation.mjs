// The table's presentation receives its pile limit at composition.
import { countDecksLeft } from "../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../engine/games/game-collect.mjs";
import { buildRankedReportRows, buildPlaces } from "../engine/table-rank.mjs";
import { STATE_QUESTION } from "../../../consts/game-vocabulary.mjs";
import { findOwlPromptKey } from "../engine/owl.mjs";
import { buildBoardScene } from "../engine/table-scene.mjs";
import { PILE_LAYER_COUNT } from "../../../config/table-motion.mjs";

export const buildTableScene = ({
	countDecksLeft: readDeckCount,
	buildCollectStandings: readCollectStandings,
	buildRankedReportRows: readRankedReportRows,
	buildPlaces: readPlaces,
	stateQuestion,
	findOwlPromptKey: resolveOwlPromptKey,
}) =>
	buildBoardScene({
		countDecksLeft: readDeckCount,
		buildCollectStandings: readCollectStandings,
		buildRankedReportRows: readRankedReportRows,
		buildPlaces: readPlaces,
		stateQuestion,
		findOwlPromptKey: resolveOwlPromptKey,
		pileLayers: PILE_LAYER_COUNT,
	});

export function buildScene(table, events, options) {
	return buildTableScene({
		countDecksLeft,
		buildCollectStandings,
		buildRankedReportRows,
		buildPlaces,
		stateQuestion: STATE_QUESTION,
		findOwlPromptKey,
	})(table, events, options);
}
