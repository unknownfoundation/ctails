import { ANIMALS, gameData } from "../../../game-tables.mjs";
import { ANSWERS_ALOUD, GAME } from "../../../consts/game-vocabulary.mjs";
import {
	engineDraft,
	hasValidSeatPortraits,
	seatsForTable,
} from "../../../engine/table-seats.mjs";
import { lengthChoice, selectedAreas } from "./areas.mjs";
import {
	cappedSeatName,
	setupDecks,
	setupDialogElement,
	setupSeconds,
	waySaid,
} from "./setup.mjs";
import {
	readCaptionChoice,
	readSetupPlayers,
} from "../adapters/setup-fields.mjs";

export function setupPosition(game, value) {
	const count = Number(value);
	const players = readSetupPlayers(setupDialogElement, count);
	const seats = seatsForTable(count, players.animals);
	const names = players.names.map(cappedSeatName);
	const offer = gameData.offers[game];
	const settings = {
		game,
		seats,
		names,
		way: waySaid() ? ANSWERS_ALOUD : offer.ways[0],
		...(offer.captionShown !== undefined && {
			captionShown: readCaptionChoice(setupDialogElement),
		}),
		...(game === GAME.ladder && { height: lengthChoice?.value }),
		...(game === GAME.collect && { services: lengthChoice?.value }),
		...(offer.deckChoices && { decks: setupDecks() }),
		areas: selectedAreas(),
		answerSeconds: setupSeconds(),
	};
	return engineDraft(
		settings,
		(_, slot) => names[slot] || players.readDefaultName(slot),
	);
}

export const validSetupPortraits = (rows) =>
	hasValidSeatPortraits(rows, ANIMALS);
