// After a turn the player can act immediately. A key or pointer movement reveals the focus.

import {
	ACTION_RESUME,
	PHASE_SUIT,
	ZONE_DECK,
} from "../../../consts/game-vocabulary.mjs";
import {
	hasPlayableFocus,
	readActionPicks,
	readFocusedCardId,
	readPanelButtons,
} from "../adapters/focus-controls.mjs";
import { focusHandoverTarget } from "../adapters/focus-effects.mjs";
import { GAME_PANEL_SELECTOR_PREFIX } from "../consts/table-markup.mjs";

export const applyTableActionFocus = (
	tablePosition,
	{
		table,
		seat,
		drawButton,
		heading,
		handover,
		action,
		focusTarget,
		pickSelector,
		suitSelector,
		isVisiblePlayTarget,
		applyPlayFocus,
	},
) => {
	if (handover || action === ACTION_RESUME) {
		// Collect offers a neighbouring hand and Flash offers the board.
		const picks = readActionPicks(table, `${pickSelector}:enabled`).filter(
			isVisiblePlayTarget,
		);
		const deck = [drawButton].find(isVisiblePlayTarget);
		const target =
			focusTarget === ZONE_DECK
				? deck
				: picks.find((button) => readFocusedCardId(button) === focusTarget);
		const card = target ?? picks[0] ?? deck;
		if (card) {
			if (!handover) return applyPlayFocus(card);
			return focusHandoverTarget(table, card, applyPlayFocus);
		}
	}
	if (!action || hasPlayableFocus(table, isVisiblePlayTarget)) return;
	if (isVisiblePlayTarget(drawButton)) return applyPlayFocus(drawButton);
	let first;
	if (!tablePosition.rules.game.handSize) {
		first = readPanelButtons(
			table,
			GAME_PANEL_SELECTOR_PREFIX + tablePosition.game,
		).find(isVisiblePlayTarget);
	} else if (tablePosition.phase === PHASE_SUIT) {
		first = readActionPicks(table, suitSelector).find(isVisiblePlayTarget);
	} else {
		first = readActionPicks(seat, `${pickSelector}:enabled`).find(
			isVisiblePlayTarget,
		);
	}
	applyPlayFocus(first ?? heading);
};
