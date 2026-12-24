// Tables, plays and helpers that the tests of table share.
import {
	flashGame as flash,
	ladderGame as ladder,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";

export const ladderTable = (options) =>
	startBoardGame(ladder, { count: 10, cards: makeDeck(28), ...options });

export const flashPosition = ({
	right = ["answer"],
	way = "pick",
	game = flash,
	wrong,
} = {}) => {
	const deck = makeDeck(20).map((record) => ({
		...record,
		right,
		...(wrong && { wrong }),
		choiceVersion: 2,
	}));
	return startBoardGame(game, {
		way,
		cards: deck,
		ruleChanges: { ways: ["pick", "aloud"] },
		random: () => () => 0,
	});
};
