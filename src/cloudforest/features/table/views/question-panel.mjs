import { WINDOW_OPEN_ATTRIBUTE } from "../../../../shared/consts/window-state.mjs";
import {
	CARD_CAPTION,
	LIVE_TABLE_PARTS,
	PICKED_CLASS,
	QUESTION_ACTIONS_CLASS,
	QUESTION_BODY,
	QUESTION_CONTENT_CLASS,
	QUESTION_CONTEXT_CLASS,
	QUESTION_PANEL,
	QUESTION_PORTRAITS_CLASS,
	QUESTION_TIMER_CLASS,
	QUESTION_TURN_CLASS,
	SUIT_WINDOW,
	TABLE_OWL_GROUP,
	PORTRAIT_CLASS,
} from "../consts/table-markup.mjs";

export const paintQuestionScroll = (dialog, findElement, top) => {
	findElement(QUESTION_BODY, dialog).scrollTop = top;
};

export const paintHiddenQuestionPanel = (dialog) => {
	dialog.close();
	dialog.hidden = true;
};

export const paintShownQuestionPanel = (dialog) => {
	dialog.hidden = false;
	dialog.show();
};

export const paintTableHold = ({
	table,
	findElement,
	selectElements,
	hold: { questionOpen, held, suitOpen },
}) => {
	table.toggleAttribute("data-question-open", questionOpen);
	for (const part of selectElements(".foot")) part.inert = held;
	for (const part of table.children) {
		const followCue = questionOpen && part.matches(TABLE_OWL_GROUP);
		part.inert = held && !part.matches(LIVE_TABLE_PARTS) && !followCue;
		if (part.matches(SUIT_WINDOW))
			part.toggleAttribute(WINDOW_OPEN_ATTRIBUTE, suitOpen);
		if (part.matches(TABLE_OWL_GROUP))
			findElement("button", part).disabled = held;
	}
};

export const paintQuestionPanel = ({
	dialog,
	findElement,
	game,
	timerMarkup,
	view,
}) => {
	dialog.dataset.game = game;
	dialog.toggleAttribute("data-revealed", view.revealed);
	const panel = findElement(QUESTION_PANEL, dialog);
	panel.dataset.suit = view.suit;
	panel.dataset.band = view.band;
	panel.dataset.card = view.card;
	findElement(`.${QUESTION_CONTEXT_CLASS}`, panel).innerHTML = view.header;
	const timer = findElement(`.${QUESTION_TIMER_CLASS}`, panel);
	if (view.timed !== Boolean(timer.firstElementChild))
		timer.innerHTML = view.timed ? timerMarkup : "";
	findElement(`.${QUESTION_CONTENT_CLASS}`, panel).innerHTML = view.body;
	findElement(`.${QUESTION_ACTIONS_CLASS}`, panel).innerHTML = view.actions;
};

export const paintQuestionPortrait = ({
	dialog,
	findElement,
	selectElements,
	seat,
}) => {
	findElement(`.${QUESTION_PORTRAITS_CLASS}`, dialog).replaceChildren(
		...(seat
			? selectElements(`.${PORTRAIT_CLASS}`, seat).map((element) =>
					element.cloneNode(true),
				)
			: []),
	);
};

export const paintQuestionTurn = (dialog, findElement, announcement) => {
	const turn = findElement(`.${QUESTION_TURN_CLASS}`, dialog);
	if (turn.textContent !== announcement) turn.textContent = announcement;
};

export const isLiftedCard = (row) => row.classList.contains(PICKED_CLASS);

export const paintLiftedCard = (row) => row.classList.add(PICKED_CLASS);

export const paintCardMarkup = (container, markup) => {
	container.innerHTML = markup;
};

export const paintClearedCardCaption = (container, findElement) =>
	findElement(CARD_CAPTION, container)?.remove();
