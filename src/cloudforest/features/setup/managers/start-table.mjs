// Setup hands the selected game and seats to the table that owns play.
import { SETUP_PAGE_COUNT } from "../../../config/setup.mjs";
import { isSetupReviewActive, currentOffer, showAreasLine } from "./areas.mjs";
import { buildSetupPosition } from "./setup-draft.mjs";
import { readChosenSetupValue, setupDialogElement } from "./setup.mjs";
import { seatsParameter, pageDocument } from "../../../board-page.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { isOfferReady } from "../../../engine/offer.mjs";
import { gameData } from "../../../game-tables.mjs";
import { soundOn, startAudio } from "../../../adapters/sound-cues.mjs";
import {
	showPartError,
	ForestPartError,
	showGameProblem,
} from "../../../adapters/parts.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { readStartButton } from "../adapters/area-controls.mjs";
import { bindStartPress, readStartFields } from "../adapters/setup-fields.mjs";
import {
	paintStartAvailability,
	paintStartDisabled,
} from "../views/area-offer.mjs";

let loadPlayingCheckpoint;
let startPlayReview;
let startPlaying;
let loadTable;
let loadBoardViews;

export function bindStartTable({
	loadPlayingCheckpoint: loadPlayingCheckpointInput,
	startPlayReview: startPlayReviewInput,
	startPlaying: startPlayingInput,
	loadTable: loadTableInput,
	loadBoardViews: loadBoardViewsInput,
}) {
	loadPlayingCheckpoint = loadPlayingCheckpointInput;
	startPlayReview = startPlayReviewInput;
	startPlaying = startPlayingInput;
	loadTable = loadTableInput;
	loadBoardViews = loadBoardViewsInput;
}

export async function resolveTableOpening({ screen, playView, gameId }) {
	if (!(isSetupReviewActive || playView)) return await loadPlayingCheckpoint();
	if (!playView && screen !== "end") return false;
	return await startPlayReview(gameId);
}
let starting;
function applyStartPending(isPending) {
	const start = readStartButton(pageDocument);
	paintStartDisabled(start, isPending);
	paintStartAvailability(start, isPending);
}
export function startGame(selection = readStart()) {
	if (!selection || readStart()?.scope !== selection.scope)
		return Promise.resolve();
	if (!starting) {
		// A press during the start would find the start pending and do nothing, so Start is held until it settles.
		applyStartPending(true);
		starting = (async () => {
			if (soundOn) startAudio();
			await Promise.all([loadTable(selection.game), loadBoardViews()]);
			if (readStart()?.scope === selection.scope)
				await startPlaying(selection.game, selection.draft);
		})().finally(() => {
			starting = null;
			// The offer line decides again whether Start is available.
			showAreasLine();
		});
	}
	return starting;
}

export function startTableControls() {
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
	const seatsValue = readChosenSetupValue(seatsParameter) || "2";
	const {
		game: selectedGame,
		isOpen,
		page,
	} = readStartFields(setupDialogElement);
	const game = selectedGame || GAME.lastCard;
	if (
		!isOpen ||
		page !== String(SETUP_PAGE_COUNT) ||
		!isOfferReady(gameData.offers[game], currentOffer)
	)
		return null;
	const draft = buildSetupPosition(game, seatsValue);
	return { game, draft, scope: JSON.stringify(draft) };
}
