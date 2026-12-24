import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";
import { cards as collectCards } from "./sheet-table.mjs";

export const startLiveTable = (game = flash) =>
	startBoardGame(game, {
		count: (() => {
			if (game === flash) {
				return 20;
			}
			if (game === collect) {
				return 10;
			}
			return 5;
		})(),
		seats: 2,
		cards: game === collect ? collectCards : makeDeck(160),
	});

export const moveLiveClock = ({ engine, table, type, now, fields = {} }) =>
	engine.applyTableAction(table, {
		type,
		now,
		tableId: table.tableId,
		revision: table.revision,
		...fields,
	}).table;
