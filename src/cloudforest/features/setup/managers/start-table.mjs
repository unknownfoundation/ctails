// Setup hands the selected game and seats to the table that owns play.
import { reviewSetup, currentOffer } from "./areas.mjs";
import { setupPosition } from "./setup-draft.mjs";
import { chosen, setupDialogElement } from "./setup.mjs";
import { SEATS_PARAMETER, pageDocument } from "../../../board-page.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { isOfferReady } from "../../../engine/offer.mjs";
import { gameData } from "../../../game-tables.mjs";
import { soundOn, audio } from "../../../adapters/sound-cues.mjs";
import {
	showPartError,
	ForestPartError,
	showGameProblem,
} from "../../../adapters/parts.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { bindStartPress, readStartFields } from "../adapters/setup-fields.mjs";

let restorePlaying;
let openPlayReview;
let startPlaying;
let loadTable;
let loadBoardViews;

export function connectStartTable({
	restorePlaying: restoreTable,
	openPlayReview: openReview,
	startPlaying: startTable,
	loadTable: loadTablePart,
	loadBoardViews: loadBoards,
}) {
	restorePlaying = restoreTable;
	openPlayReview = openReview;
	startPlaying = startTable;
	loadTable = loadTablePart;
	loadBoardViews = loadBoards;
}

export async function routeTable({ screen, playView, gameId }) {
	if (!reviewSetup && !playView) return restorePlaying();
	if (!playView && screen !== "end") return false;
	return openPlayReview(gameId);
}
let starting;
export function startGame(selection = readStart()) {
	if (!selection || readStart()?.scope !== selection.scope)
		return Promise.resolve();
	starting ??= (async () => {
		if (soundOn) audio();
		await Promise.all([loadTable(selection.game), loadBoardViews()]);
		if (readStart()?.scope === selection.scope)
			await startPlaying(selection.game, selection.draft);
	})().finally(() => {
		starting = null;
	});
	return starting;
}

export function initializeStartTable() {
	starting = null;
	bindStartPress(pageDocument, () => {
		if (starting) return;
		const selection = readStart();
		startGame(selection).then(
			() => readPageNotices().withdraw(startGame),
			(error) => {
				if (readStart()?.scope === selection?.scope)
					showPartError(error, startGame, () => startGame(selection));
				else if (!(error instanceof ForestPartError)) showGameProblem(error);
			},
		);
	});
}

function readStart() {
	const seatsValue = chosen(SEATS_PARAMETER) || "2";
	const {
		game: selectedGame,
		isOpen,
		page,
	} = readStartFields(setupDialogElement);
	const game = selectedGame || GAME.lastCard;
	if (
		!isOpen ||
		page !== "2" ||
		!isOfferReady(gameData.offers[game], currentOffer)
	)
		return null;
	const draft = setupPosition(game, seatsValue);
	return { game, draft, scope: JSON.stringify(draft) };
}
