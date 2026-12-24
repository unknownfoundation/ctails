// After a turn the player can act immediately. A key or pointer movement reveals the focus.
import { GAME_PANEL_SELECTOR_PREFIX } from "../consts/table-markup.mjs";
import { PHASE_SUIT, ACTION_RESUME } from "../../../consts/game-vocabulary.mjs";
import {
	hasPlayableFocus,
	readActionPicks,
	readFocusCard,
	readPanelButtons,
} from "../adapters/focus-controls.mjs";
import { showHandoverFocus } from "./focus-effects.mjs";

export function focusAfterTableAction(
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
		focusPlay,
	},
) {
	if (handover || action === ACTION_RESUME) {
		// Collect offers a neighbouring hand and Flash offers the board.
		const picks = readActionPicks(table, `${pickSelector}:enabled`).filter(
			isVisiblePlayTarget,
		);
		const deck = [drawButton].find(isVisiblePlayTarget);
		const target =
			focusTarget === "deck"
				? deck
				: picks.find((button) => readFocusCard(button) === focusTarget);
		const card = target ?? picks[0] ?? deck;
		if (card) {
			if (!handover) return focusPlay(card);
			return showHandoverFocus(table, card, focusPlay);
		}
	}
	if (!action || hasPlayableFocus(table, isVisiblePlayTarget)) return;
	if (isVisiblePlayTarget(drawButton)) return focusPlay(drawButton);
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
	focusPlay(first ?? heading);
}
