// Lost checkpoints recover through the same setup as a new game.
import { loadAnswerIndex } from "./answer-index.mjs";
import { applySelectedGame, showSetup, findGameCard } from "./setup.mjs";
import {
	showForestNotice,
	loadDecks,
	loadTableStyles,
	showPartError,
} from "../../../adapters/parts.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { gameData } from "../../../game-tables.mjs";
import { buildCheckpointStore } from "../../../adapters/checkpoint-store.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
let lostGame;
let readSetupAreas;
let startGame;
let isSetupReview;

export function startLostGameRecovery({
	source,
	readAreas,
	startTable,
	isSetupReview: isSetupReviewInput,
}) {
	readSetupAreas = readAreas;
	startGame = startTable;
	isSetupReview = isSetupReviewInput;
	lostGame = null;
	gameStorageUnavailable = false;

	return buildCheckpointStore({
		...source,
		readClock: Date.now,
		fingerprint: gameData.fingerprint,
		lost: (game) => {
			lostGame = game ?? GAME.lastCard;
		},
		notice: () => {
			if (!isSetupReview()) showGameStorageNotice();
		},
	});
}

export let gameStorageUnavailable;

export function showGameStorageNotice() {
	gameStorageUnavailable = true;
	readPageNotices().withdraw(showAnswerStorageNotice);
	showForestNotice("notice.store", showGameStorageNotice);
}

export async function startReplacementGame(game) {
	const areas = readSetupAreas();
	const startReplacement = async () => {
		await Promise.all([loadDecks(areas), loadTableStyles(), loadAnswerIndex()]);
		applySelectedGame(game);
		showSetup(2, findGameCard(game));
		await startGame();
	};
	showForestNotice("notice.lost", startReplacementGame);
	try {
		await startReplacement();
	} catch (error) {
		showPartError(error, startReplacementGame, startReplacement);
	}
}

export function takeLostGame() {
	const game = lostGame;
	lostGame = null;
	return game;
}

export function showAnswerStorageNotice() {
	if (!(isSetupReview() || gameStorageUnavailable))
		showForestNotice("notice.history", showAnswerStorageNotice);
}
