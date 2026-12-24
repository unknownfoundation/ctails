// Setup hands the selected game and seats to the table that owns play.

import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { pageDocument, seatsParameter } from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showGameProblem, showPartError } from "../../../adapters/notices.mjs";
import { ForestPartError } from "../../../adapters/parts.mjs";
import { isSoundOn, loadAudioContext } from "../../../adapters/sound-cues.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import { isOfferReady } from "../../../engine/offer.mjs";
import {
	readOfferDialog,
	readStartButton,
} from "../adapters/area-controls.mjs";
import { bindStartPress } from "../adapters/setup-fields.mjs";
import { SETUP_PAGE_COUNT } from "../consts/setup-pages.mjs";
import {
	paintStartAvailability,
	paintStartDisabled,
} from "../views/setup-areas.mjs";
import { currentOffer, isSetupReviewActive, showAreasLine } from "./areas.mjs";
import { readChosenSetupValue, setupDialogElement } from "./setup.mjs";
import { buildSetupDraft } from "./setup-draft.mjs";

let applyPlayingCheckpointRecovery;

let startPlayReview;

let startPlaying;

let applyTableResources;

let loadBoardViews;

let starting;

const applyStartPending = (isPending) => {
	const start = readStartButton(pageDocument);
	paintStartDisabled(start, isPending);
	paintStartAvailability(start, isPending);
};

const readStart = () => {
	const seatsValue =
		readChosenSetupValue(seatsParameter) || gameData.seats.chosen;
	const {
		game: selectedGame,
		isOpen,
		page,
	} = readOfferDialog(setupDialogElement);
	const game = selectedGame || gameData.firstGame;
	if (
		!isOpen ||
		page !== String(SETUP_PAGE_COUNT) ||
		!isOfferReady(currentOffer)
	)
		return null;
	const draft = buildSetupDraft(game, seatsValue);
	return { game, draft, scope: JSON.stringify(draft) };
};

export const bindStartTable = ({
	applyPlayingCheckpointRecovery: applyPlayingCheckpointRecoveryInput,
	startPlayReview: startPlayReviewInput,
	startPlaying: startPlayingInput,
	applyTableResources: applyTableResourcesInput,
	loadBoardViews: loadBoardViewsInput,
}) => {
	applyPlayingCheckpointRecovery = applyPlayingCheckpointRecoveryInput;
	startPlayReview = startPlayReviewInput;
	startPlaying = startPlayingInput;
	applyTableResources = applyTableResourcesInput;
	loadBoardViews = loadBoardViewsInput;
};

export const resolveTableOpening = async ({ screen, playView, gameId }) => {
	if (!(isSetupReviewActive || playView))
		return await applyPlayingCheckpointRecovery();
	if (!playView && screen !== PAGE_SCREEN.end) return false;
	return await startPlayReview(gameId);
};

export const isStartPending = () => Boolean(starting);

export const startGame = (selection = readStart()) => {
	if (!selection || readStart()?.scope !== selection.scope)
		return Promise.resolve();
	if (!starting) {
		// A press during the start would find the start pending and do nothing, so Start is held until it settles.
		applyStartPending(true);
		starting = (async () => {
			if (isSoundOn()) loadAudioContext();
			await Promise.all([
				applyTableResources(selection.game),
				loadBoardViews(),
			]);
			if (readStart()?.scope === selection.scope)
				await startPlaying(selection.game, selection.draft);
		})().finally(() => {
			starting = null;
			// The offer line decides again whether Start is available.
			showAreasLine();
		});
	}
	return starting;
};

export const startTableControls = () => {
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
};
