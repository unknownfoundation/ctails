import { gameData } from "../../../adapters/game-tables.mjs";
import { ANSWER_MODE_ALOUD } from "../../../consts/game-vocabulary.mjs";
import { selectGameSettingsFields } from "../../../engine/game-settings-fields.mjs";
import {
	buildEngineDraft,
	buildSeatsForTable,
} from "../../../engine/table-seats.mjs";
import {
	readCaptionChoice,
	readSetupPlayers,
} from "../adapters/setup-fields.mjs";
import { lengthChoice, readSelectedAreas } from "./areas.mjs";
import {
	formatCappedSeatName,
	isSpokenWay,
	readSetupDecks,
	readSetupSeconds,
	setupDialogElement,
} from "./setup.mjs";

export const buildSetupDraft = (game, value) => {
	const count = Number(value);
	const players = readSetupPlayers(setupDialogElement, count);
	const seats = buildSeatsForTable(count, players.animals);
	const names = players.names.map(formatCappedSeatName);
	const offer = gameData.offers[game];
	const settings = {
		game,
		seats,
		names,
		way: isSpokenWay() ? ANSWER_MODE_ALOUD : offer.ways[0],
		...selectGameSettingsFields(game, {
			...(offer.captionShown !== undefined && {
				captionShown: readCaptionChoice(setupDialogElement),
			}),
			height: lengthChoice?.value,
			services: lengthChoice?.value,
		}),
		...(offer.deckChoices && { decks: readSetupDecks() }),
		areas: readSelectedAreas(),
		answerSeconds: readSetupSeconds(),
	};
	return buildEngineDraft(
		settings,
		(_value, slot) => names[slot] || players.readDefaultName(slot),
	);
};
