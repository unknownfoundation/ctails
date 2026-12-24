// Lost checkpoints recover through the same setup as a new game.
import { loadAnswerIndex } from "./answer-index.mjs";
import { setGame, openSet, gameCard } from "./setup.mjs";
import {
	showForestNotice,
	loadDecks,
	styleTable,
	showPartError,
} from "../../../adapters/parts.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { gameData } from "../../../game-tables.mjs";
import { savedGame } from "../../../adapters/checkpoint-store.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
let lostGame;
let setupAreas;
let startGame;
let isReviewSetup;

export function startLostGameRecovery({
	source,
	readAreas,
	startTable,
	readReviewSetup,
}) {
	setupAreas = readAreas;
	startGame = startTable;
	isReviewSetup = readReviewSetup;
	lostGame = null;
	gameStorageUnavailable = false;

	return savedGame({
		...source,
		fingerprint: gameData.fingerprint,
		lost: (game) => {
			lostGame = game ?? GAME.lastCard;
		},
		notice: () => {
			if (!isReviewSetup()) showGameStorageNotice();
		},
	});
}

export let gameStorageUnavailable;

export function showGameStorageNotice() {
	gameStorageUnavailable = true;
	readPageNotices().withdraw(showAnswerStorageNotice);
	showForestNotice("notice.store", showGameStorageNotice);
}

export async function replaceLostGame(game) {
	const areas = setupAreas();
	const replace = async () => {
		await Promise.all([loadDecks(areas), styleTable(), loadAnswerIndex()]);
		setGame(game);
		openSet(2, gameCard(game));
		await startGame();
	};
	showForestNotice("notice.lost", replaceLostGame);
	try {
		await replace();
	} catch (error) {
		showPartError(error, replaceLostGame, replace);
	}
}

export function takeLostGame() {
	const game = lostGame;
	lostGame = null;
	return game;
}

export function showAnswerStorageNotice() {
	if (!isReviewSetup() && !gameStorageUnavailable)
		showForestNotice("notice.history", showAnswerStorageNotice);
}
