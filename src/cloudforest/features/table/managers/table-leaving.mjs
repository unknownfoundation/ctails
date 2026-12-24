// A replay starts from the saved setup.

import {
	gameData,
	hasValidSetupPortraits,
} from "../../../adapters/game-tables.mjs";
import { showGameProblem } from "../../../adapters/notices.mjs";
import { writePageAddress } from "../../../adapters/page-history.mjs";
import { loadDecks, loadTableStyles } from "../../../adapters/parts.mjs";
import { HOME_PAGE } from "../../../consts/resource-addresses.mjs";
import { isOfferReady, resolveSelectedOffer } from "../../../engine/offer.mjs";
import { buildEngineDraft } from "../../../engine/table-seats.mjs";
import {
	isControlDisabled,
	writeControlDisabled,
} from "../adapters/table-controls.mjs";
import { isConfirmingEnd } from "./pause.mjs";
import { clearTurnLightHold } from "./seat-lights.mjs";
import {
	applyTableMotionFreeze,
	isMotionBusy,
	stopTableMotion,
	tableMotionDone,
} from "./table-motion.mjs";
import {
	isReviewing,
	isTableLost,
	playDraft,
	playing,
	playingCards,
	readPlayName,
} from "./table-opening.mjs";
import { startPlayClock } from "./table-session-actions.mjs";

const RESTART_UNAVAILABLE_MESSAGE =
	"The table cannot restart with its current settings";

let readPreferences;

let applyAnswerIndex;

let openReplaySetup;

const readReplayDraft = () => {
	return (
		(isReviewing
			? null
			: readPreferences().readSettingsForTable(playing.table.tableId)) ??
		playDraft
	);
};

export const bindTableLeaving = ({
	readPreferences: readPreferencesInput,
	applyAnswerIndex: applyAnswerIndexInput,
	openReplaySetup: openReplaySetupInput,
}) => {
	readPreferences = readPreferencesInput;
	applyAnswerIndex = applyAnswerIndexInput;
	openReplaySetup = openReplaySetupInput;
};

export const startConfirmedRestart = async (control) => {
	if (isControlDisabled(control) || isTableLost || !isConfirmingEnd) return;
	const draft = readReplayDraft();
	const before = playing.table.tableId;
	const rule = gameData.offers[draft.game];
	const offer = resolveSelectedOffer({
		rule,
		cards: [...playingCards.values()],
		areas: draft.areas,
		seats: draft.seats.length,
		services: draft.services,
	});
	if (
		!isOfferReady(offer) ||
		(rule.heights && !offer.counts.includes(draft.height)) ||
		!hasValidSetupPortraits(draft.seats)
	) {
		showGameProblem(new Error(RESTART_UNAVAILABLE_MESSAGE));
		return;
	}
	writeControlDisabled(control, true);
	try {
		if (isMotionBusy) {
			stopTableMotion();
			await tableMotionDone;
			applyTableMotionFreeze(false);
		}
		clearTurnLightHold();
		const result = await playing.start(buildEngineDraft(draft, readPlayName));
		if (!result.table) showGameProblem(new Error(RESTART_UNAVAILABLE_MESSAGE));
		else if (playing.table.tableId !== before && !isTableLost) startPlayClock();
	} finally {
		writeControlDisabled(control, false);
	}
};

export const startReplayPosition = async () => {
	const draft = readReplayDraft();
	await Promise.all([
		applyAnswerIndex(),
		loadTableStyles(),
		loadDecks(draft.areas),
	]);
	openReplaySetup(draft);
};

export const showGameChoice = async () => {
	if (!isReviewing) await playing.clearPlaySession();
	writePageAddress(HOME_PAGE);
};
