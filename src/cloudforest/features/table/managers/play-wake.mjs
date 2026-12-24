// A live visible uncovered table may keep its screen awake. Play can continue without it.

import { logError } from "../../../../shared/logger.mjs";
import { pageDocument } from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { isPageHidden } from "../../../adapters/page-lifecycle.mjs";
import {
	bindReleasedWakeLock,
	loadScreenWakeLock,
	readWakeLock,
} from "../adapters/play-page.mjs";
import { isReviewing, isTableLost, playing } from "./table-opening.mjs";

let heldWake;

let requestingWake;

let isSetupReview;

const isWakeWanted = () =>
	playing?.table &&
	!isReviewing &&
	!isSetupReview() &&
	!isTableLost &&
	!isPageHidden(pageDocument) &&
	!playing.table.endReason &&
	!playing.table.covers.length &&
	gameData.shared.keepScreenAwake;

export const bindPlayWake = (isSetupReviewInput) => {
	isSetupReview = isSetupReviewInput;
};

export const applyPlayWake = () => {
	if (!isWakeWanted()) {
		if (heldWake) heldWake.release().catch(logError);
		return;
	}
	if (heldWake || requestingWake) return;
	const wakeLock = readWakeLock();
	if (!wakeLock) return;
	requestingWake = true;
	loadScreenWakeLock(wakeLock)
		.then((lock) => {
			if (!isWakeWanted()) return lock.release();
			heldWake = lock;
			bindReleasedWakeLock(lock, () => {
				if (heldWake === lock) heldWake = null;
			});
		})
		.catch(logError)
		.finally(() => {
			requestingWake = false;
		});
};
