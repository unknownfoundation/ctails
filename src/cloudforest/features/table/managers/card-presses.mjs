// A lifted hand card stays readable until the next press.
import {
	$$,
	table,
	$,
	tablePauseButton,
	pageDocument,
	end,
	main,
} from "../../../board-page.mjs";
import {
	LIFTED_CARDS,
	PICK,
	END_AGAIN,
} from "../../../consts/table-markup.mjs";
import {
	registerPageLayerCloser,
	registerPageMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import { questionWindow } from "./question-window.mjs";
import { sendPlay, resumePlaying } from "./table-session-actions.mjs";
import { playing } from "./table-opening.mjs";
import { rememberTableFocus, visiblePlayTarget } from "./focus.mjs";
import { finishEndCeremony } from "../../ending/managers/ending.mjs";
import { pauseShown } from "./pause.mjs";
import { GAME } from "../../../engine/offer.mjs";

export function lowerLiftedCards() {
	$$(LIFTED_CARDS, table).forEach((card) => {
		card.classList.remove("picked");
	});
}
export function initializeCardPresses() {
	registerPageLayerCloser(() => {
		if (questionWindow && !questionWindow.hidden) {
			sendPlay("pause");
			return true;
		}
		if ($(LIFTED_CARDS, table)) {
			lowerLiftedCards();
			return true;
		}
		return toggleTablePause();
	});
	pageDocument.addEventListener("click", (e) => {
		if (!e.target.closest(PICK)) lowerLiftedCards();
	});
	registerPageMainAction(() => {
		if (end?.classList.contains("end-animated")) return finishEndCeremony;
		if (main.dataset.screen === "end")
			return document.getElementById(END_AGAIN);
		if (pauseShown) return resumePlaying;
		if (questionWindow && !questionWindow.hidden) {
			return $$('.show-ans, .confirm, [data-g-go="next"]', questionWindow).find(
				visiblePlayTarget,
			);
		}
		if (playing?.table?.game === GAME.collect)
			return $$(".g-collect button[data-move]", table).find(visiblePlayTarget);
		return null;
	});
}

// Escape can resume the pause while keeping a required suit choice in place.
function toggleTablePause() {
	const covers = playing?.table?.covers;
	if (!covers || playing.table.endReason || table.hidden) return false;
	if (!covers.length) {
		if (playing.table.phase === "suit") return false;
		rememberTableFocus(tablePauseButton);
		sendPlay("pause");
		return true;
	}
	resumePlaying();
	return true;
}
