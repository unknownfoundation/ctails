import { animals, gameData } from "../../../game-tables.mjs";
import { ANSWERS_ALOUD, GAME } from "../../../consts/game-vocabulary.mjs";
import {
	buildEngineDraft,
	hasValidSeatPortraits,
	buildSeatsForTable,
} from "../../../engine/table-seats.mjs";
import { lengthChoice, readSelectedAreas } from "./areas.mjs";
import {
	formatCappedSeatName,
	readSetupDecks,
	setupDialogElement,
	readSetupSeconds,
	isSpokenWay,
} from "./setup.mjs";
import {
	readCaptionChoice,
	readSetupPlayers,
} from "../adapters/setup-fields.mjs";

export function buildSetupPosition(game, value) {
	const count = Number(value);
	const players = readSetupPlayers(setupDialogElement, count);
	const seats = buildSeatsForTable(count, players.animals);
	const names = players.names.map(formatCappedSeatName);
	const offer = gameData.offers[game];
	const settings = {
		game,
		seats,
		names,
		way: isSpokenWay() ? ANSWERS_ALOUD : offer.ways[0],
		...(offer.captionShown !== undefined && {
			captionShown: readCaptionChoice(setupDialogElement),
		}),
		...(game === GAME.ladder && { height: lengthChoice?.value }),
		...(game === GAME.collect && { services: lengthChoice?.value }),
		...(offer.deckChoices && { decks: readSetupDecks() }),
		areas: readSelectedAreas(),
		answerSeconds: readSetupSeconds(),
	};
	return buildEngineDraft(
		settings,
		(_value, slot) => names[slot] || players.readDefaultName(slot),
	);
}

export const hasValidSetupPortraits = (rows) =>
	hasValidSeatPortraits(rows, animals);
