// Lost checkpoints recover through the same setup as a new game.

import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { applyAnswerIndex } from "../../../adapters/answer-index.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showForestNotice, showPartError } from "../../../adapters/notices.mjs";
import { loadDecks, loadTableStyles } from "../../../adapters/parts.mjs";
import { SETUP_PAGE_COUNT } from "../consts/setup-pages.mjs";
import { applySelectedGame, findGameCard, showSetup } from "./setup.mjs";

let lostGame;

let readSetupAreas;

let startGame;

let isSetupReview;

export let isGameStorageUnavailable;

export const startReplacementGame = async (game) => {
	const areas = readSetupAreas();
	const startReplacement = async () => {
		await Promise.all([
			loadDecks(areas),
			loadTableStyles(),
			applyAnswerIndex(),
		]);
		applySelectedGame(game);
		showSetup(SETUP_PAGE_COUNT, findGameCard(game));
		await startGame();
	};
	showForestNotice("notice.lost", startReplacementGame);
	try {
		await startReplacement();
	} catch (error) {
		showPartError(error, startReplacementGame, startReplacement);
	}
};

export const takeLostGame = () => {
	const game = lostGame;
	lostGame = null;
	return game;
};

export const showAnswerStorageNotice = () => {
	if (!(isSetupReview() || isGameStorageUnavailable))
		showForestNotice("notice.history", showAnswerStorageNotice);
};

export const showGameStorageNotice = () => {
	isGameStorageUnavailable = true;
	readPageNotices().withdraw(showAnswerStorageNotice);
	showForestNotice("notice.store", showGameStorageNotice);
};

export const startLostGameRecovery = ({
	readAreas,
	startTable,
	isSetupReview: isSetupReviewInput,
}) => {
	readSetupAreas = readAreas;
	startGame = startTable;
	isSetupReview = isSetupReviewInput;
	lostGame = null;
	isGameStorageUnavailable = false;

	return {
		lost: (game) => {
			lostGame = game ?? gameData.firstGame;
		},
		notice: () => {
			if (!isSetupReview()) showGameStorageNotice();
		},
	};
};
